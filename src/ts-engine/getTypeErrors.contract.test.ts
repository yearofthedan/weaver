import { describe, expect } from "vitest";
import { FIXTURES, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { getTypeErrors } from "../operations/getTypeErrors.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TsMorphEngine } from "./engine.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("getTypeErrors operation", () => {
  describe("single file mode (file param provided)", () => {
    test("returns type errors with correct shape for a file with errors", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/broken.ts`, makeScope(dir));

      expect(result.errorCount).toBe(3);
      expect(result.diagnostics).toHaveLength(3);
      expect(result.truncated).toBe(false);

      for (const diag of result.diagnostics) {
        expect(diag.file).toBe(`${dir}/src/broken.ts`);
        expect(diag.line).toBeGreaterThan(0);
        expect(diag.col).toBeGreaterThan(0);
        expect(diag.code).toBeGreaterThan(0);
        expect(typeof diag.code).toBe("number");
        expect(diag.message.length).toBeGreaterThan(0);
      }
    });

    test("pins the exact error codes, positions and messages for broken.ts", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/broken.ts`, makeScope(dir));

      const diags = result.diagnostics.slice().sort((a, b) => a.line - b.line);

      expect(diags[0]).toMatchObject({
        line: 6,
        col: 17,
        code: 2345,
        message: "Argument of type 'string' is not assignable to parameter of type 'number'.",
      });
      expect(diags[1]).toMatchObject({
        line: 8,
        col: 7,
        code: 2322,
        message: "Type 'number' is not assignable to type 'string'.",
      });
      expect(diags[2]).toMatchObject({
        line: 10,
        col: 7,
        code: 2322,
        message: "Type 'number' is not assignable to type 'boolean'.",
      });
    });

    test("returns only the top-level message for chained diagnostics, not the full chain", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/chained-error.ts`, makeScope(dir));

      expect(result.diagnostics).toHaveLength(1);
      const { message } = result.diagnostics[0];

      expect(message).toContain("not assignable to type '(x: string) => number'");
      expect(message).not.toContain("Types of parameters");
      expect(message).not.toContain("Type 'string' is not assignable to type 'number'");
    });

    test("returns empty diagnostics for a clean file", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/clean.ts`, makeScope(dir));

      expect(result.diagnostics).toHaveLength(0);
      expect(result.errorCount).toBe(0);
      expect(result.truncated).toBe(false);
    });

    test("throws FILE_NOT_FOUND for a non-existent file", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      await expect(
        getTypeErrors(compiler, `${dir}/src/doesNotExist.ts`, makeScope(dir)),
      ).rejects.toMatchObject({ code: "FILE_NOT_FOUND" });
    });

    test("throws WORKSPACE_VIOLATION for a file outside the workspace", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      await expect(getTypeErrors(compiler, "/etc/hosts", makeScope(dir))).rejects.toMatchObject({
        code: "WORKSPACE_VIOLATION",
      });
    });

    test("errorCount equals diagnostics.length when not truncated", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/broken.ts`, makeScope(dir));

      expect(result.errorCount).toBe(result.diagnostics.length);
      expect(result.truncated).toBe(false);
    });

    test("caps at 100 and sets truncated=true when a single file has more than 100 errors", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/many-errors.ts`, makeScope(dir));

      expect(result.truncated).toBe(true);
      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBe(105);
    });
  });

  describe("single file mode — exactly 100 errors", () => {
    test("is not truncated and errorCount equals 100 when a file has exactly 100 errors", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.ts100Errors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, `${dir}/src/exactly-100.ts`, makeScope(dir));

      expect(result.truncated).toBe(false);
      expect(result.errorCount).toBe(100);
      expect(result.diagnostics).toHaveLength(100);
    });
  });

  describe("project-wide mode (no file param)", () => {
    test("returns errors from all files in the project", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.errorCount).toBeGreaterThan(100);
      expect(result.diagnostics).toHaveLength(100);
      expect(result.truncated).toBe(true);
    });

    test("caps at 100 and sets truncated=true; errorCount reflects the full total", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.truncated).toBe(true);
      expect(result.diagnostics).toHaveLength(100);
      expect(result.errorCount).toBeGreaterThan(100);
      expect(result.errorCount).toBeGreaterThan(result.diagnostics.length);
    });

    test("each diagnostic in project-wide results has the correct shape", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      for (const diag of result.diagnostics) {
        expect(typeof diag.file).toBe("string");
        expect(diag.file.length).toBeGreaterThan(0);
        expect(diag.line).toBeGreaterThan(0);
        expect(diag.col).toBeGreaterThan(0);
        expect(typeof diag.code).toBe("number");
        expect(diag.code).toBeGreaterThan(0);
        expect(typeof diag.message).toBe("string");
        expect(diag.message.length).toBeGreaterThan(0);
      }
    });
  });

  describe("project-wide mode — exactly 100 errors", () => {
    test("is not truncated and errorCount equals 100 when the project has exactly 100 errors", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.ts100Errors.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.truncated).toBe(false);
      expect(result.errorCount).toBe(100);
      expect(result.diagnostics).toHaveLength(100);
    });
  });

  describe("project-wide mode — clean project", () => {
    test("returns empty result for a project with no errors", async ({ seedNamedFixture }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.diagnostics).toHaveLength(0);
      expect(result.errorCount).toBe(0);
      expect(result.truncated).toBe(false);
    });
  });

  describe("project-wide mode — workspace holds a JS file the program excludes", () => {
    test("reports no errors for a .js file the compiled program excludes", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": JSON.stringify({
          compilerOptions: { strict: true },
          include: ["src"],
        }),
        "src/main.ts": "export const value: number = 1;",
        "jest.config.js": "module.exports = { testEnvironment: 'node' };",
      });
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.diagnostics).toHaveLength(0);
      expect(result.errorCount).toBe(0);
      expect(result.truncated).toBe(false);
    });

    test("still reports errors inside a .js file when allowJs and checkJs put it in the program", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": JSON.stringify({
          compilerOptions: { strict: true, allowJs: true, checkJs: true },
          include: ["src", "jest.config.js"],
        }),
        "src/main.ts": "export const value: number = 1;",
        "jest.config.js": "const bad = 5;\nbad.toUpperCase();\n",
      });
      const compiler = new TsMorphEngine(dir);

      const result = await getTypeErrors(compiler, undefined, makeScope(dir));

      expect(result.errorCount).toBe(1);
      expect(result.diagnostics).toHaveLength(1);
      expect(result.diagnostics[0]).toMatchObject({
        file: `${dir}/jest.config.js`,
        code: 2339,
      });
    });
  });
});
