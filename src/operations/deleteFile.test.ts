import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, vi } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { deleteFile } from "./deleteFile.js";
import type { Engine } from "./engine.js";

function makeScope(workspace: string): WorkspaceScope {
  return new WorkspaceScope(workspace, new NodeFileSystem());
}

function makeStubEngine(overrides: Partial<Engine> = {}): Engine {
  return {
    resolveOffset: vi.fn(),
    getRenameLocations: vi.fn(),
    getReferencesAtPosition: vi.fn(),
    getDefinitionAtPosition: vi.fn(),
    getEditsForFileRename: vi.fn(),
    readFile: vi.fn(),
    afterFileRename: vi.fn(),
    afterSymbolMove: vi.fn(),
    moveDirectory: vi.fn(),
    deleteFile: vi.fn(),
    ...overrides,
  } as Engine;
}

describe("deleteFile operation", () => {
  describe("SENSITIVE_FILE rejection", () => {
    test("throws SENSITIVE_FILE when the target is a sensitive file", async ({ dir }) => {
      const envFile = path.join(dir, ".env");
      fs.writeFileSync(envFile, "SECRET=abc\n", "utf8");

      const engine = makeStubEngine();

      await expect(deleteFile(engine, envFile, makeScope(dir))).rejects.toMatchObject({
        code: "SENSITIVE_FILE",
      });

      expect(fs.existsSync(envFile)).toBe(true);
    });

    test("does not call engine.deleteFile when the target is sensitive", async ({ dir }) => {
      const envFile = path.join(dir, ".env");
      fs.writeFileSync(envFile, "SECRET=abc\n", "utf8");

      const engineDeleteFile = vi.fn();
      const engine = makeStubEngine({ deleteFile: engineDeleteFile });

      await expect(deleteFile(engine, envFile, makeScope(dir))).rejects.toMatchObject({
        code: "SENSITIVE_FILE",
      });

      expect(engineDeleteFile).not.toHaveBeenCalled();
    });
  });

  test("returns filesSkipped populated by the engine's work", async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({ "src/target.ts": "export const x = 1;\n" });
    const targetFile = `${dir}/src/target.ts`;
    const skippedFile = `/outside/workspace/file.ts`;

    const scope = makeScope(dir);
    scope.recordSkipped(skippedFile);

    const engineDeleteFile = vi.fn().mockResolvedValue({ importRefsRemoved: 0 });
    const engine = makeStubEngine({ deleteFile: engineDeleteFile });

    const result = await deleteFile(engine, targetFile, scope);

    expect(result.filesSkipped).toContain(skippedFile);
    expect(result.filesSkipped).toStrictEqual(scope.skipped);
  });
});
