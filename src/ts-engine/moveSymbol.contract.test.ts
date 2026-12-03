import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { FIXTURES, readFile, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { moveSymbol } from "../operations/moveSymbol.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TsMorphEngine } from "./engine.js";

describe("moveSymbol operation — TsMorphEngine integration", () => {
  test("moves a symbol end-to-end: source updated, dest created, importer updated", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const tsCompiler = new TsMorphEngine();
    const scope = new WorkspaceScope(dir, new NodeFileSystem());

    const result = await moveSymbol(
      tsCompiler,
      `${dir}/src/utils.ts`,
      "greetUser",
      `${dir}/src/helpers.ts`,
      scope,
    );

    expect(result.symbolName).toBe("greetUser");
    expect(result.sourceFile).toBe(`${dir}/src/utils.ts`);
    expect(result.destFile).toBe(`${dir}/src/helpers.ts`);
    expect(readFile(dir, "src/helpers.ts")).toContain("greetUser");
    expect(readFile(dir, "src/utils.ts")).not.toContain("greetUser");
    expect(readFile(dir, "src/main.ts")).toContain('"./helpers.js"');
    expect(readFile(dir, "src/main.ts")).not.toContain('"./utils"');
    expect(result.filesModified).toContain(`${dir}/src/utils.ts`);
    expect(result.filesModified).toContain(`${dir}/src/helpers.ts`);
  });

  test("expanded project graph rewrites out-of-tsconfig test file imports end-to-end", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    // simple-ts fixture: tsconfig.include = ["src/**/*.ts"], so tests/ is outside the project.
    // tests/utils.test.ts imports greetUser from "../src/utils".
    // After moving greetUser to src/helpers.ts, the expanded project graph (via workspace root)
    // must rewrite the test file.
    const tsCompiler = new TsMorphEngine(dir);
    const scope = new WorkspaceScope(dir, new NodeFileSystem());

    const result = await moveSymbol(
      tsCompiler,
      `${dir}/src/utils.ts`,
      "greetUser",
      `${dir}/src/helpers.ts`,
      scope,
    );

    const testContent = fs.readFileSync(path.join(dir, "tests/utils.test.ts"), "utf8");
    expect(testContent).toContain("../src/helpers.js");
    expect(testContent).not.toContain("../src/utils");
    expect(result.filesModified).toContain(path.join(dir, "tests/utils.test.ts"));
  });
});

describe("moveSymbol — workspace boundary", () => {
  test("filesSkipped includes importers outside the workspace boundary when inside the ts project", async ({
    dir: _dir,
    seedNamedFixture,
  }) => {
    await seedNamedFixture(FIXTURES.simpleTs.name);
    const tmpDir = fs.mkdtempSync(
      path.join(fs.realpathSync("/tmp"), "ns-movesymbol-int-boundary-"),
    );
    try {
      fs.mkdirSync(path.join(tmpDir, "src"), { recursive: true });
      fs.mkdirSync(path.join(tmpDir, "lib"), { recursive: true });
      // tsconfig includes all TS files so ts-morph sees the lib/consumer.ts importer
      fs.writeFileSync(
        path.join(tmpDir, "tsconfig.json"),
        JSON.stringify({ compilerOptions: { strict: true }, include: ["**/*.ts"] }),
      );
      fs.writeFileSync(
        path.join(tmpDir, "src/utils.ts"),
        "export function add(a: number, b: number): number { return a + b; }\n",
      );
      fs.writeFileSync(
        path.join(tmpDir, "lib/consumer.ts"),
        'import { add } from "../src/utils";\nexport const result = add(1, 2);\n',
      );
      // Workspace is scoped to src/ only — lib/ is outside the boundary
      const scope = new WorkspaceScope(path.join(tmpDir, "src"), new NodeFileSystem());
      const tsCompiler = new TsMorphEngine();

      const result = await moveSymbol(
        tsCompiler,
        path.join(tmpDir, "src/utils.ts"),
        "add",
        path.join(tmpDir, "src/helpers.ts"),
        scope,
      );

      expect(result.filesSkipped.some((f) => f.includes("consumer.ts"))).toBe(true);
      expect(fs.readFileSync(path.join(tmpDir, "lib/consumer.ts"), "utf8")).toContain(
        "../src/utils",
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
