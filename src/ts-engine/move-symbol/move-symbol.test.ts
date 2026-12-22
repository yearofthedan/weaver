import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect } from "vitest";
import { readFile, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsMoveSymbol } from "./move-symbol.js";

const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ["**/*.ts"] });

function makeScope(root: string): WorkspaceScope {
  return new WorkspaceScope(root, new NodeFileSystem());
}

describe("tsMoveSymbol", () => {
  describe("boundary skipping", () => {
    test("records importer outside the workspace boundary as skipped, not modified", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": TSCONFIG,
        "src/utils.ts": "export function add(a: number, b: number): number { return a + b; }\n",
        "lib/consumer.ts": 'import { add } from "../src/utils";\nexport const r = add(1, 2);\n',
      });
      const scope = makeScope(path.join(dir, "src"));
      const p = new ProjectHost();

      await tsMoveSymbol(
        p,
        path.join(dir, "src/utils.ts"),
        "add",
        path.join(dir, "src/helpers.ts"),
        scope,
      );

      expect(scope.skipped.some((f) => f.includes("consumer.ts"))).toBe(true);
      expect(scope.modified.some((f) => f.includes("consumer.ts"))).toBe(false);
      expect(readFile(dir, "lib/consumer.ts")).toContain("../src/utils");
    });

    test("leaves a re-export outside the workspace boundary alone and records it as skipped", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": TSCONFIG,
        "src/a.ts": "export const first = 1;\n",
        "lib/index.ts": 'export { first } from "../src/a";\n',
      });
      const scope = makeScope(path.join(dir, "src"));

      await tsMoveSymbol(
        new ProjectHost(),
        path.join(dir, "src/a.ts"),
        "first",
        path.join(dir, "src/b.ts"),
        scope,
      );

      expect(scope.skipped).toEqual([path.join(dir, "lib/index.ts")]);
      expect(scope.modified).toEqual([path.join(dir, "src/a.ts"), path.join(dir, "src/b.ts")]);
      expect(readFile(dir, "lib/index.ts")).toBe('export { first } from "../src/a";\n');
    });

    test("skipped includes dirty source file outside the workspace root", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": TSCONFIG,
        "lib/utils.ts": "export function add(a: number, b: number): number { return a + b; }\n",
      });
      const scope = makeScope(path.join(dir, "src"));
      const p = new ProjectHost();

      await tsMoveSymbol(
        p,
        path.join(dir, "lib/utils.ts"),
        "add",
        path.join(dir, "src/helpers.ts"),
        scope,
      );

      expect(scope.skipped.some((f) => f.includes("lib/utils.ts"))).toBe(true);
      expect(scope.modified.some((f) => f.includes("src/helpers.ts"))).toBe(true);
      expect(readFile(dir, "lib/utils.ts")).toContain("add");
    });
  });

  describe("source import after move", () => {
    test("keeps a byte-order mark at the start of the file when prepending that import", async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        "tsconfig.json": TSCONFIG,
        "src/a.ts":
          "﻿export function Foo(): string { return 'foo'; }\nexport function Bar(): string { return Foo(); }\n",
        "src/dest.ts": "",
      });
      const srcPath = path.join(dir, "src/a.ts");
      const scope = makeScope(dir);

      await tsMoveSymbol(new ProjectHost(), srcPath, "Foo", path.join(dir, "src/dest.ts"), scope);

      const bytes = fs.readFileSync(srcPath);
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
      expect(bytes.indexOf(Buffer.from([0xef, 0xbb, 0xbf]), 1)).toBe(-1);
    });
  });

  test("keeps the source's CRLF line endings in the source and the destination", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/a.ts":
        "export const base = 1;\r\n\r\nexport const first = base;\r\n\r\nexport const second = first;\r\n",
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, "src/a.ts"),
      "first",
      path.join(dir, "src/b.ts"),
      makeScope(dir),
    );

    expect(readFile(dir, "src/a.ts")).toBe(
      'import { first } from "./b";\r\n\r\nexport const base = 1;\r\n\r\nexport const second = first;\r\n',
    );
    expect(readFile(dir, "src/b.ts")).toBe(
      'import { base } from "./a";\r\n\r\nexport const first = base;\r\n',
    );
  });
});
