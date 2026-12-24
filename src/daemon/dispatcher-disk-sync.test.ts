import * as nodeFs from "node:fs";
import * as path from "node:path";
import { describe, expect, vi } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { daemonSelfWrites } from "../daemon-freshness/daemon-self-writes.js";
import { syncWithDisk } from "../daemon-freshness/sync-with-disk.js";
import { dispatchRequest } from "./dispatcher.js";

const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ["src"] });

function recordAll(dir: string, files: string[]): void {
  for (const file of files) daemonSelfWrites.diskStamps.record(path.join(dir, file));
}

describe("a request sent right after an edit made outside the daemon", () => {
  test("finds references from the text on disk", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/lib.ts": "export function first(): void {}\nexport function second(): void {}\n",
    });
    recordAll(dir, ["src/lib.ts"]);
    const lib = path.join(dir, "src/lib.ts");
    const secondLine = { method: "findReferences", params: { file: lib, line: 2, col: 17 } };
    expect(await dispatchRequest(secondLine, dir)).toMatchObject({ symbolName: "second" });

    nodeFs.writeFileSync(
      lib,
      "// banner\nexport function first(): void {}\nexport function second(): void {}\n",
    );

    expect(await dispatchRequest(secondLine, dir)).toEqual({
      status: "success",
      symbolName: "first",
      references: [{ file: lib, line: 2, col: 17, length: 5 }],
    });
  });

  test("type-checks a write against the text on disk of the file it imports", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/value.ts": "export const value: number = 1;\n",
      "src/use.ts":
        'import { value } from "./value";\nexport const n: number = value;\nexport const marker = "one";\n',
    });
    recordAll(dir, ["src/value.ts", "src/use.ts"]);
    const warm = await dispatchRequest(
      { method: "replaceText", params: { pattern: '"one"', replacement: '"two"' } },
      dir,
    );
    expect(warm).toMatchObject({ status: "success", typeErrorCount: 0 });

    nodeFs.writeFileSync(path.join(dir, "src/value.ts"), 'export const value: string = "a";\n');

    const after = await dispatchRequest(
      { method: "replaceText", params: { pattern: '"two"', replacement: '"three"' } },
      dir,
    );
    expect(after).toMatchObject({
      status: "warn",
      typeErrorCount: 1,
      typeErrors: [{ file: path.join(dir, "src/use.ts"), line: 2, code: 2322 }],
    });
  });
});

describe("a sync right after the daemon's own write", () => {
  test.for([
    ["replaceText", () => ({ pattern: "greet", replacement: "welcome" })],
    [
      "moveFile",
      (dir: string) => ({
        oldPath: path.join(dir, "src/lib.ts"),
        newPath: path.join(dir, "src/moved.ts"),
      }),
    ],
    ["deleteFile", (dir: string) => ({ file: path.join(dir, "src/lib.ts") })],
  ] as const)(
    "finds nothing to refresh after %s",
    async ([method, paramsFor], { seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": TSCONFIG,
        "src/lib.ts": "export function greet(): void {}\n",
        "src/use.ts": 'import { greet } from "./lib";\ngreet();\n',
      });
      recordAll(dir, ["src/lib.ts", "src/use.ts"]);
      const written = await dispatchRequest({ method, params: paramsFor(dir) }, dir);
      expect(written.status).not.toBe("error");
      const engine = { invalidateFile: vi.fn(), invalidateAll: vi.fn() };

      syncWithDisk(daemonSelfWrites.diskStamps, engine);

      expect(engine.invalidateFile).not.toHaveBeenCalled();
      expect(engine.invalidateAll).not.toHaveBeenCalled();
    },
  );
});

describe("a file the watcher ignores", () => {
  test.for([
    ["a non-source file", "notes.md"],
    ["a source file in a skipped directory", "dist/out.ts"],
  ] as const)("never refreshes the engine: %s", async ([, file], { seedInlineFixture }) => {
    const dir = await seedInlineFixture({ "tsconfig.json": TSCONFIG, [file]: "one\n" });
    const absolute = path.join(dir, file);
    const written = await dispatchRequest(
      {
        method: "replaceText",
        params: {
          edits: [{ file: absolute, line: 1, col: 1, oldText: "one", newText: "two" }],
          checkTypeErrors: false,
        },
      },
      dir,
    );
    expect(written).toMatchObject({ status: "success", filesModified: [absolute] });
    nodeFs.unlinkSync(absolute);
    const engine = { invalidateFile: vi.fn(), invalidateAll: vi.fn() };

    syncWithDisk(daemonSelfWrites.diskStamps, engine);

    expect(engine.invalidateFile).not.toHaveBeenCalled();
    expect(engine.invalidateAll).not.toHaveBeenCalled();
  });
});
