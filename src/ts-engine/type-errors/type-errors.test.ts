import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsGetTypeErrors } from "./type-errors.js";

describe("tsGetTypeErrors", () => {
  test("invalidateProject makes the next check read from disk too", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const engine = new ProjectHost(dir);
    const file = path.join(dir, "src/utils.ts");
    const scope = new WorkspaceScope(dir, new NodeFileSystem());

    expect(tsGetTypeErrors(engine, file, scope, null).errorCount).toBe(0);

    fs.writeFileSync(file, 'export const greetUser: number = "not a number";\n');
    engine.invalidateProject(file);

    expect(tsGetTypeErrors(engine, file, scope, null).errorCount).toBe(1);
  });
});
