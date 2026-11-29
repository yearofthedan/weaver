import { describe, expect, vi } from "vitest";
import { FIXTURES, readFile, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { InMemoryFileSystem } from "../ports/in-memory-filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { makeMockCompiler } from "../ts-engine/__testHelpers__/mock-compiler.js";
import { TsMorphEngine } from "../ts-engine/engine.js";
import { rename } from "./rename.js";

function makeScope(workspace: string): WorkspaceScope {
  return new WorkspaceScope(workspace, new NodeFileSystem());
}

describe("rename action", () => {
  describe("with TsMorphEngine", () => {
    test("renames a function at its declaration site", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const compiler = new TsMorphEngine();

      const result = await rename(
        compiler,
        `${dir}/src/utils.ts`,
        1,
        17,
        "greetPerson",
        makeScope(dir),
      );

      expect(result.symbolName).toBe("greetUser");
      expect(result.newName).toBe("greetPerson");
      expect(result.filesModified).toHaveLength(2);

      expect(readFile(dir, "src/utils.ts")).toContain("greetPerson");
      expect(readFile(dir, "src/main.ts")).toContain("greetPerson");
    });

    test("renames a function from a call site", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const compiler = new TsMorphEngine();

      const result = await rename(
        compiler,
        `${dir}/src/main.ts`,
        3,
        13,
        "sayHello",
        makeScope(dir),
      );

      expect(result.symbolName).toBe("greetUser");
      expect(result.newName).toBe("sayHello");
      expect(result.filesModified).toHaveLength(2);

      expect(readFile(dir, "src/utils.ts")).toContain("sayHello");
      expect(readFile(dir, "src/main.ts")).toContain("sayHello");
    });

    test("throws FILE_NOT_FOUND for non-existent file", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const compiler = new TsMorphEngine();

      await expect(
        rename(compiler, `${dir}/src/doesNotExist.ts`, 1, 1, "foo", makeScope(dir)),
      ).rejects.toMatchObject({ code: "FILE_NOT_FOUND" });
    });

    test("throws SYMBOL_NOT_FOUND for out-of-range line", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const compiler = new TsMorphEngine();

      await expect(
        rename(compiler, `${dir}/src/utils.ts`, 999, 1, "foo", makeScope(dir)),
      ).rejects.toMatchObject({ code: "SYMBOL_NOT_FOUND" });
    });
  });

  describe("with TsMorphEngine — multi-importer", () => {
    test("renames across three files (multi-importer)", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.multiImporter.name);
      const compiler = new TsMorphEngine();

      const result = await rename(compiler, `${dir}/src/utils.ts`, 1, 17, "sum", makeScope(dir));

      expect(result.symbolName).toBe("add");
      expect(result.newName).toBe("sum");
      expect(result.filesModified).toHaveLength(3);

      expect(readFile(dir, "src/utils.ts")).toContain("sum");
      expect(readFile(dir, "src/featureA.ts")).toContain("sum");
      expect(readFile(dir, "src/featureB.ts")).toContain("sum");
    });
  });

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
