import { describe, expect, vi } from "vitest";
import { fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { InMemoryFileSystem } from "../ports/in-memory-filesystem.js";
import { makeMockCompiler } from "./__testHelpers__/mock-compiler.js";
import { rename } from "./rename.js";

describe("rename action", () => {
  describe("via mock engine", () => {
    const sourceFile = "/ws/src/auth.ts";

    function scopeWith(file: string): WorkspaceScope {
      const vfs = new InMemoryFileSystem();
      vfs.writeFile(file, "");
      return new WorkspaceScope("/ws", vfs);
    }

    test("delegates to engine.rename() and returns the result", async () => {
      const expected = {
        filesModified: [sourceFile],
        filesSkipped: [],
        symbolName: "greetUser",
        newName: "greetPerson",
        locationCount: 2,
      };
      const compiler = makeMockCompiler({
        rename: vi.fn().mockResolvedValue(expected),
      });

      const scope = scopeWith(sourceFile);
      const result = await rename(compiler, sourceFile, 1, 17, "greetPerson", scope);

      expect(result).toEqual(expected);
      expect(compiler.rename).toHaveBeenCalledWith(sourceFile, 1, 17, "greetPerson", scope);
    });

    test("propagates errors thrown by engine.rename()", async () => {
      const compiler = makeMockCompiler({
        rename: vi.fn().mockRejectedValue({ code: "SYMBOL_NOT_FOUND" }),
      });

      const scope = scopeWith(sourceFile);

      await expect(rename(compiler, sourceFile, 1, 17, "newName", scope)).rejects.toMatchObject({
        code: "SYMBOL_NOT_FOUND",
      });
    });
  });
});
