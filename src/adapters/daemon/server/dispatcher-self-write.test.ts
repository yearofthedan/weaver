import * as fs from "node:fs";
import * as path from "node:path";
import { afterEach, describe, expect, vi } from "vite-plus/test";
import { fixtureTest as test } from "../../../__testHelpers__/helpers.js";
import { TsMorphEngine } from "../../../ts-engine/engine.js";
import { daemonSelfWrites } from "../freshness/daemon-self-writes.js";
import { dispatchRequest } from "./dispatcher.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("a write dispatched through the daemon", () => {
  test("is recorded, so its own watcher event is suppressed", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ include: ["src"] }),
      "src/greet.ts": "export const greeting = 'hello';\n",
    });
    const file = path.join(dir, "src/greet.ts");

    const result = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "hello", replacement: "goodbye", workspace: dir },
      },
      dir,
    );
    expect(result.status).not.toBe("error");

    expect(daemonSelfWrites.shouldSuppress(file)).toBe(true);
  });

  test("leaves a file it did not touch unsuppressed", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ include: ["src"] }),
      "src/greet.ts": "export const greeting = 'hello';\n",
      "src/untouched.ts": "export const other = 'hello';\n",
    });

    await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "hello",
          replacement: "goodbye",
          glob: "src/greet.ts",
          workspace: dir,
        },
      },
      dir,
    );

    expect(daemonSelfWrites.shouldSuppress(path.join(dir, "src/untouched.ts"))).toBe(false);
  });

  test("is seen by a later check of a file that imports the written one, even when the write skipped its own check", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, module: "NodeNext", moduleResolution: "NodeNext" },
        include: ["src"],
      }),
      "src/value.mts": "export const value: number = 1;\n",
      "src/use.mts":
        'import { value } from "./value.mjs";\nexport const s: number = value;\nexport const marker = "one";\n',
    });
    const use = path.join(dir, "src/use.mts");

    const warm = await dispatchRequest(
      { method: "replaceText", params: { pattern: '"one"', replacement: '"two"' } },
      dir,
    );
    expect(warm).toMatchObject({ status: "success", typeErrorCount: 0 });

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "export const value: number = 1;",
          replacement: "export const value: string = 'three';",
          checkTypeErrors: false,
        },
      },
      dir,
    );
    expect(written.status).not.toBe("error");

    const after = await dispatchRequest(
      { method: "replaceText", params: { pattern: '"two"', replacement: '"four"' } },
      dir,
    );
    expect(after).toMatchObject({
      status: "warn",
      typeErrors: expect.arrayContaining([expect.objectContaining({ file: use, code: 2322 })]),
    });
  });
});

describe("a read dispatched after a write that skipped the type check", () => {
  test("answers from the text on disk once an inserted line has moved the symbol", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] }),
      "src/lib.ts": "export function greet(name: string): string {\n  return name;\n}\n",
      "src/a.ts":
        'import { greet } from "./lib";\n\nconsole.log(greet("one"));\nconsole.log(greet("two"));\n',
    });
    const lib = path.join(dir, "src/lib.ts");
    const caller = path.join(dir, "src/a.ts");

    const warm = await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 1, col: 17 } },
      dir,
    );
    expect(warm).toMatchObject({ status: "success", symbolName: "greet" });

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "export function",
          replacement: "// banner\nexport function",
          checkTypeErrors: false,
        },
      },
      dir,
    );
    expect(written.status).not.toBe("error");

    const after = (await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 2, col: 17 } },
      dir,
    )) as Record<string, unknown>;
    expect(after).toMatchObject({ status: "success", symbolName: "greet" });
    expect(after.references).toEqual(
      expect.arrayContaining([
        { file: lib, line: 2, col: 17, length: 5 },
        { file: caller, line: 1, col: 10, length: 5 },
        { file: caller, line: 3, col: 13, length: 5 },
        { file: caller, line: 4, col: 13, length: 5 },
      ]),
    );
  });

  test("answers from disk for a .mts source, which the engine tracks too", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, module: "NodeNext", moduleResolution: "NodeNext" },
        include: ["src/**/*.mts"],
      }),
      "src/lib.mts": "export function greet(name: string): string {\n  return name;\n}\n",
    });
    const lib = path.join(dir, "src/lib.mts");

    const warm = await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 1, col: 17 } },
      dir,
    );
    expect(warm).toMatchObject({ status: "success", symbolName: "greet" });

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "export function",
          replacement: "// banner\nexport function",
          checkTypeErrors: false,
        },
      },
      dir,
    );
    expect(written.status).not.toBe("error");

    const after = await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 2, col: 17 } },
      dir,
    );
    expect(after).toMatchObject({ status: "success", symbolName: "greet" });
  });

  test("completes a read of a surviving file after an unchecked deleteFile", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] }),
      "src/keep.ts": "export function keep(): number {\n  return 1;\n}\n",
      "src/gone.ts": "export function gone(): number {\n  return 2;\n}\n",
    });
    const keep = path.join(dir, "src/keep.ts");
    const gone = path.join(dir, "src/gone.ts");

    const warm = await dispatchRequest(
      { method: "findReferences", params: { file: gone, line: 1, col: 17 } },
      dir,
    );
    expect(warm).toMatchObject({ status: "success", symbolName: "gone" });

    const deleted = await dispatchRequest(
      { method: "deleteFile", params: { file: gone, checkTypeErrors: false } },
      dir,
    );
    expect(deleted.status).not.toBe("error");

    const after = await dispatchRequest(
      { method: "findReferences", params: { file: keep, line: 1, col: 17 } },
      dir,
    );
    expect(after).toMatchObject({ status: "success", symbolName: "keep" });
  });

  test("reports a .mts write whose tsconfig does not list the file as not type-checked", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, module: "NodeNext", moduleResolution: "NodeNext" },
        include: ["src"],
      }),
      "script.mts": "export function greet(): string {\n  return 'hi';\n}\n",
    });
    const script = path.join(dir, "script.mts");

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "return 'hi';", replacement: "return 42;", glob: "script.mts" },
      },
      dir,
    );

    expect(written).toMatchObject({
      status: "warn",
      typeErrorCount: 0,
      typeErrors: [],
      filesNotTypeChecked: [script],
    });
  });

  test("reports a .cts write's type errors with the check left on", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, module: "NodeNext", moduleResolution: "NodeNext" },
        include: ["src"],
      }),
      "src/lib.cts": "export function greet(): string {\n  return 'hi';\n}\n",
    });
    const file = path.join(dir, "src/lib.cts");

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "return 'hi';", replacement: "return 42;", glob: "src/lib.cts" },
      },
      dir,
    );

    expect(written).toMatchObject({
      status: "warn",
      typeErrorCount: 1,
      typeErrors: [expect.objectContaining({ file, line: 2, col: 3, code: 2322 })],
    });
  });

  test("reports a .mts write in a directory the tsconfig does not include as not type-checked", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({
        compilerOptions: { strict: true, module: "NodeNext", moduleResolution: "NodeNext" },
        include: ["src"],
      }),
      "dist/gen.mts": "export function greet(): string {\n  return 'hi';\n}\n",
    });
    const gen = path.join(dir, "dist/gen.mts");

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: { edits: [{ file: gen, line: 2, col: 10, oldText: "'hi'", newText: "42" }] },
      },
      dir,
    );

    expect(written).toMatchObject({
      status: "warn",
      filesModified: [gen],
      typeErrorCount: 0,
      typeErrors: [],
      filesNotTypeChecked: [gen],
    });
    expect(fs.readFileSync(gen, "utf8")).toContain("return 42;");
  });

  test("returns the operation's response when a refresh throws", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] }),
      "src/lib.ts": "export function greet(name: string): string {\n  return name;\n}\n",
    });
    const lib = path.join(dir, "src/lib.ts");
    await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 1, col: 17 } },
      dir,
    );
    vi.spyOn(TsMorphEngine.prototype, "refreshWrittenFile").mockImplementation(() => {
      throw new Error("EACCES: permission denied");
    });

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          pattern: "export function",
          replacement: "// banner\nexport function",
          checkTypeErrors: false,
        },
      },
      dir,
    );

    expect(written.status).toBe("success");
    expect(fs.readFileSync(lib, "utf8")).toContain("// banner");
  });

  test("still answers from disk when the post-write check ran and refreshed", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] }),
      "src/lib.ts": "export function greet(name: string): string {\n  return name;\n}\n",
    });
    const lib = path.join(dir, "src/lib.ts");

    await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 1, col: 17 } },
      dir,
    );

    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: { pattern: "export function", replacement: "// banner\nexport function" },
      },
      dir,
    );
    expect(written).toMatchObject({ status: "success", typeErrorCount: 0 });

    const after = await dispatchRequest(
      { method: "findReferences", params: { file: lib, line: 2, col: 17 } },
      dir,
    );
    expect(after).toMatchObject({ status: "success", symbolName: "greet" });
  });
});
