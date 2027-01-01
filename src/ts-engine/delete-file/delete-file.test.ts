import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsDeleteFile } from "./delete-file.js";

describe("tsDeleteFile", () => {
  test("skips out-of-workspace importers without writing them", async ({ seedNamedFixture }) => {
    const root = await seedNamedFixture(FIXTURES.crossBoundary.name);
    const workspace = path.join(root, "workspace");
    const targetFile = path.join(workspace, "src", "utils.ts");
    const consumerFile = path.join(root, "consumer", "main.ts");
    const consumerBefore = fs.readFileSync(consumerFile, "utf8");

    const scope = new WorkspaceScope(workspace, new NodeFileSystem());
    await tsDeleteFile(new ProjectHost(), targetFile, scope);

    expect(fs.readFileSync(consumerFile, "utf8")).toBe(consumerBefore);
    expect(scope.skipped).toContain(consumerFile);
    expect(fs.existsSync(targetFile)).toBe(false);
  });
});
