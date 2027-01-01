import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vite-plus/test";
import { FIXTURES, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsMoveSymbol } from "./move-symbol.js";

function makeScope(root: string): WorkspaceScope {
  return new WorkspaceScope(root, new NodeFileSystem());
}

describe("tsMoveSymbol — error cases and conflict detection", () => {
  describe("SYMBOL_EXISTS — conflict detection", () => {
    test.for([
      ["a function", "export function FOO(): void {}"],
      ["a class", "export class FOO {}"],
    ])(
      "throws SYMBOL_EXISTS when dest exports %s with the same name",
      async ([, decl], { seedNamedFixture }) => {
        const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
        const tsCompiler = new ProjectHost();
        const scope = makeScope(dir);
        fs.writeFileSync(path.join(dir, "src/a.ts"), "export const FOO = 1;\n");
        fs.writeFileSync(path.join(dir, "src/b.ts"), `${decl}\n`);
        await expect(
          tsMoveSymbol(
            tsCompiler,
            path.join(dir, "src/a.ts"),
            "FOO",
            path.join(dir, "src/b.ts"),
            scope,
          ),
        ).rejects.toMatchObject({ code: "SYMBOL_EXISTS" });
      },
    );

    test("throws SYMBOL_EXISTS when dest has a non-exported same-name declaration", async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const tsCompiler = new ProjectHost();
      const scope = makeScope(dir);
      fs.writeFileSync(path.join(dir, "src/a.ts"), "export const FOO = 1;\n");
      fs.writeFileSync(path.join(dir, "src/b.ts"), "const FOO = 42;\n");
      await expect(
        tsMoveSymbol(
          tsCompiler,
          path.join(dir, "src/a.ts"),
          "FOO",
          path.join(dir, "src/b.ts"),
          scope,
        ),
      ).rejects.toMatchObject({ code: "SYMBOL_EXISTS" });
    });
  });

  test("throws NOT_SUPPORTED, writing nothing, when dest is not a TypeScript or JavaScript file", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": "{}",
      "src/a.ts": "export const FOO = 1;\n",
    });
    const scope = makeScope(dir);

    await expect(
      tsMoveSymbol(
        new ProjectHost(),
        path.join(dir, "src/a.ts"),
        "FOO",
        path.join(dir, "src/b.vue"),
        scope,
      ),
    ).rejects.toMatchObject({ code: "NOT_SUPPORTED" });
    expect(scope.modified).toEqual([]);
    expect(fs.existsSync(path.join(dir, "src/b.vue"))).toBe(false);
  });
});
