import * as path from "node:path";
import { describe, expect } from "vitest";
import { FIXTURES, readFile, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsExtractFunction } from "./extract-function.js";

const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ["src/**/*.ts"] });

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("tsExtractFunction", () => {
  test("creates a new function and replaces the selection with a call", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/target.ts": `export function outer(n: number): void {
  const doubled = n * 2;
  const msg = \`Value is \${doubled}\`;
  console.log(msg);
}
`,
    });
    const filePath = path.join(dir, "src/target.ts");

    // Select from line 2 col 3 ("const doubled...") through line 4 col 19
    // (end of "console.log(msg);", inclusive of semicolon).
    const result = await tsExtractFunction(
      new ProjectHost(),
      filePath,
      2,
      3,
      4,
      19,
      "logDoubled",
      makeScope(dir),
    );

    expect(result.filesModified).toEqual([filePath]);
    expect(result.filesSkipped).toEqual([]);
    expect(result.functionName).toBe("logDoubled");
    const written = readFile(dir, "src/target.ts");
    expect(written).toContain("function logDoubled");
    expect(written).toContain("logDoubled(");
  });

  test("filesModified contains exactly the source file — no other files are written", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/target.ts": `export function run(x: number): number {
  const result = x + 1;
  return result;
}
`,
    });
    const filePath = path.join(dir, "src/target.ts");

    // Select line 2 col 3 to col 22 — the body of `const result = x + 1;`.
    const result = await tsExtractFunction(
      new ProjectHost(),
      filePath,
      2,
      3,
      2,
      22,
      "increment",
      makeScope(dir),
    );

    expect(result.filesModified).toHaveLength(1);
    expect(result.filesModified[0]).toBe(filePath);
    expect(result.filesSkipped).toEqual([]);
  });

  test("parameterCount reflects the number of parameters inferred by the compiler", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/target.ts": `export function compute(x: number, y: number): number {
  const sum = x + y;
  return sum;
}
`,
    });
    const filePath = path.join(dir, "src/target.ts");

    // Select the `x + y` expression: line 2, col 15 ('x') through col 19 (after 'y').
    // Two outer-scope references → extracted fn should have ≥ 2 params.
    const result = await tsExtractFunction(
      new ProjectHost(),
      filePath,
      2,
      15,
      2,
      19,
      "add",
      makeScope(dir),
    );

    expect(result.parameterCount).toBeGreaterThanOrEqual(2);
    const written = readFile(dir, "src/target.ts");
    expect(written).toContain("function add(");
  });

  test("parameterCount is 0 when the extracted code references no outer-scope variables", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/target.ts": `export function run(): number {
  const val = 42;
  return val;
}
`,
    });
    const filePath = path.join(dir, "src/target.ts");

    // Select just "42" (line 2 cols 15–16) — a literal, no outer references → zero params.
    const result = await tsExtractFunction(
      new ProjectHost(),
      filePath,
      2,
      15,
      2,
      16,
      "magicNumber",
      makeScope(dir),
    );

    expect(result.parameterCount).toBe(0);
  });

  test("extracted function uses the provided name and is written to the file", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/target.ts": `export function wrapper(a: number, b: number): number {
  const product = a * b;
  return product;
}
`,
    });
    const filePath = path.join(dir, "src/target.ts");

    // Select `a * b` on line 2, cols 19 ('a') through 23 (after 'b').
    const result = await tsExtractFunction(
      new ProjectHost(),
      filePath,
      2,
      19,
      2,
      23,
      "multiply",
      makeScope(dir),
    );

    expect(result.functionName).toBe("multiply");
    const written = readFile(dir, "src/target.ts");
    expect(written).toContain("function multiply(");
  });

  test("throws NOT_SUPPORTED when no extractable code exists at the given range", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const filePath = path.join(dir, "src/utils.ts");
    // Empty range at line 1 col 1 — nothing to extract.
    await expect(
      tsExtractFunction(new ProjectHost(), filePath, 1, 1, 1, 1, "myFn", makeScope(dir)),
    ).rejects.toMatchObject({ code: "NOT_SUPPORTED" });
  });
});
