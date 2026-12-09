import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES, fixtureTest as test } from "../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TsMorphEngine } from "./engine.js";

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

// simple-ts fixture:
//   src/utils.ts  line 1, col 17 → greetUser
//   src/main.ts   line 1, col 10 → greetUser (import)
//                 line 3, col 13 → greetUser (call)

describe("TsMorphEngine", () => {
  it("implements Engine interface shape", () => {
    const p = new TsMorphEngine();
    expect(typeof p.resolveOffset).toBe("function");
    expect(typeof p.getReferencesAtPosition).toBe("function");
    expect(typeof p.getDefinitionAtPosition).toBe("function");
    expect(typeof p.readFile).toBe("function");
    expect(typeof p.rename).toBe("function");
    expect(typeof p.moveFile).toBe("function");
    expect(typeof p.moveSymbol).toBe("function");
    expect(typeof p.moveDirectory).toBe("function");
    expect(typeof p.deleteFile).toBe("function");
  });

  test("refreshWrittenFile re-reads the project and keeps the program the check built", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const p = new TsMorphEngine();
    const file = path.join(dir, "src/utils.ts");
    const scope = makeScope(dir);
    expect((await p.getTypeErrors(file, scope)).errorCount).toBe(0);

    fs.writeFileSync(file, "// banner\nexport const x: number = 'not-a-number';\n");
    p.refreshWrittenFile(file);

    // `x` sits at offset 23 of the new text: 10 of banner, 13 of "export const ".
    expect(p.resolveOffset(file, 2, 14)).toBe(23);
    // Still the program built from the text on disk: this method is the ts-morph half alone.
    expect((await p.getTypeErrors(file, scope)).errorCount).toBe(0);

    p.refreshFile(file);

    expect((await p.getTypeErrors(file, scope)).errorCount).toBe(1);
  });

  test("evictAllDiagnosticParses makes the next check read from disk", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const engine = new TsMorphEngine(dir);
    const file = path.join(dir, "src/utils.ts");
    const scope = makeScope(dir);

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(0);

    fs.writeFileSync(file, 'export const greetUser: number = "not a number";\n');
    engine.evictAllDiagnosticParses();

    expect((await engine.getTypeErrors(file, scope)).errorCount).toBe(1);
  });

  test("evictAllDiagnosticParses leaves a project-wide check unchanged", async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.tsErrors.name);
    const engine = new TsMorphEngine(dir);
    const scope = makeScope(dir);

    const before = await engine.getTypeErrors(undefined, scope);
    engine.evictAllDiagnosticParses();
    const after = await engine.getTypeErrors(undefined, scope);

    expect(after.diagnostics).toEqual(before.diagnostics);
    expect(after.errorCount).toBe(before.errorCount);
    expect(after.checked).toEqual(before.checked);
  });
});
