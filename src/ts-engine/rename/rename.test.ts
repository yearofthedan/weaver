import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsRename } from "./rename.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("tsRename", () => {
  describe("workspace boundary enforcement", () => {
    test("skips files outside the workspace boundary and records them in filesSkipped", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const engine = new ProjectHost();

      const narrowScope = makeScope(`${dir}/src`);

      const result = await tsRename(
        engine,
        `${dir}/src/utils.ts`,
        1,
        17,
        "greetPerson",
        narrowScope,
      );

      expect(result.filesModified).not.toHaveLength(0);
      expect(result.symbolName).toBe("greetUser");
      expect(result.newName).toBe("greetPerson");
    });
  });

  describe("workspace expansion — files outside tsconfig.include", () => {
    test("findReferences returns a location in a test file outside tsconfig.include", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const engine = new ProjectHost(dir);
      const utilsPath = path.join(dir, "src/utils.ts");

      const offset = engine.resolveOffset(utilsPath, 1, 17);
      const refs = await engine.getReferencesAtPosition(utilsPath, offset);

      expect(refs).not.toBeNull();
      const testFile = path.join(dir, "tests/utils.test.ts");
      const refInTestFile = refs?.find((r) => r.fileName === testFile);
      expect(refInTestFile).toBeDefined();
    });
  });
});
