import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TsMorphEngine } from "../ts-engine/engine.js";
import {
  evictAllDiagnosticParses,
  evictDiagnosticParse,
  getProjectEngine,
  invalidateAll,
  invalidateFile,
  refreshWrittenFile,
} from "./engine-provider.js";

const TSCONFIG = JSON.stringify({
  compilerOptions: {
    target: "ES2022",
    module: "NodeNext",
    moduleResolution: "NodeNext",
    strict: true,
    noEmit: true,
  },
  include: ["src"],
});

describe("getProjectEngine", () => {
  it("answers two calls for the same daemon from one engine", async () => {
    const first = await getProjectEngine("/ws");

    expect(await getProjectEngine("/ws")).toBe(first);
    expect(first).toBeInstanceOf(TsMorphEngine);
  });

  it("builds a fresh engine once invalidateAll has dropped the loaded one", async () => {
    const first = await getProjectEngine("/ws");

    invalidateAll();

    expect(await getProjectEngine("/ws")).not.toBe(first);
  });
});

describe("invalidation of the loaded engine", () => {
  test("invalidateFile makes the next check read the file from disk", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/a.ts": "export const value: number = 1;\n",
    });
    const file = path.join(dir, "src/a.ts");
    const engine = await getProjectEngine(dir);
    const scope = new WorkspaceScope(dir, new NodeFileSystem());

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    invalidateFile(file);

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(1);
  });

  test("evictAllDiagnosticParses makes the next check read from disk", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/a.ts": "export const value: number = 1;\n",
    });
    const file = path.join(dir, "src/a.ts");
    const engine = await getProjectEngine(dir);
    const scope = new WorkspaceScope(dir, new NodeFileSystem());

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    evictAllDiagnosticParses();

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(1);
  });

  test("refreshWrittenFile keeps the diagnostic program the post-write check built", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/a.ts": "export const value: number = 1;\n",
    });
    const file = path.join(dir, "src/a.ts");
    const engine = await getProjectEngine(dir);
    const scope = new WorkspaceScope(dir, new NodeFileSystem());
    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    refreshWrittenFile(file);

    // Still the program built from the text on disk: evicting it here would make the next
    // check rebuild a program the write had no reason to invalidate.
    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(0);
  });
});

describe("invalidation with no engine loaded", () => {
  it("invalidateFile does nothing", () => {
    expect(() => invalidateFile("/some/file.ts")).not.toThrow();
  });

  it("refreshWrittenFile does nothing", () => {
    expect(() => refreshWrittenFile("/some/file.ts")).not.toThrow();
  });

  it("evictDiagnosticParse does nothing", () => {
    expect(() => evictDiagnosticParse("/some/file.ts")).not.toThrow();
  });

  it("evictAllDiagnosticParses does nothing", () => {
    expect(() => evictAllDiagnosticParses()).not.toThrow();
  });
});
