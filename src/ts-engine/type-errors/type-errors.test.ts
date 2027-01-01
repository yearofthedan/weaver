import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { ProjectHost } from "../project/project-host.js";
import { tsGetTypeErrors } from "./type-errors.js";

describe("tsGetTypeErrors", () => {
  test("invalidateProject makes the next check read from disk too", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const engine = new ProjectHost(dir);
    const file = path.join(dir, "src/utils.ts");

    expect(tsGetTypeErrors(engine, file)?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const greetUser: number = "not a number";\n');
    engine.invalidateProject(file);

    expect(tsGetTypeErrors(engine, file)?.errorCount).toBe(1);
  });
});
