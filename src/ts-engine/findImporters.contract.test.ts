import { describe, expect } from "vitest";
import { FIXTURES, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { findImporters } from "../operations/findImporters.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TsMorphEngine } from "./engine.js";

const nodeFs = new NodeFileSystem();

describe("findImporters against TsMorphEngine", () => {
  test("returns all files that import the given file", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const compiler = new TsMorphEngine();

    const result = await findImporters(compiler, `${dir}/src/utils.ts`, nodeFs);

    expect(result.fileName).toBe("utils.ts");
    expect(result.references.length).toBeGreaterThanOrEqual(1);
    expect(result.references.some((r) => r.file.endsWith("main.ts"))).toBe(true);
    for (const ref of result.references) {
      expect(ref.line).toBeGreaterThan(0);
      expect(ref.col).toBeGreaterThan(0);
      expect(ref.length).toBeGreaterThan(0);
    }
  });

  test("returns empty references for a file with no importers", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const compiler = new TsMorphEngine();

    const result = await findImporters(compiler, `${dir}/src/main.ts`, nodeFs);

    expect(result.fileName).toBe("main.ts");
    expect(result.references).toEqual([]);
  });

  test("throws FILE_NOT_FOUND for a non-existent file", async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const compiler = new TsMorphEngine();

    await expect(
      findImporters(compiler, `${dir}/src/doesNotExist.ts`, nodeFs),
    ).rejects.toMatchObject({
      code: "FILE_NOT_FOUND",
    });
  });
});
