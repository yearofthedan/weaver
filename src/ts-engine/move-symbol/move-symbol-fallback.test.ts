/**
 * Tests for the fallback scan inside ProjectHost.moveSymbol — the walk that
 * rewrites imports in files outside tsconfig.include (test files, scripts, etc.).
 *
 * These tests set up a workspace with a symbol to move and verify the fallback
 * scan behaviour: which files outside the project get rewritten, which are skipped.
 *
 * Covered here: orchestration (which files get scanned, what gets skipped).
 * Rewrite edge cases (bare specifier, .js extension, partial move, re-export)
 * are covered by ImportRewriter unit tests.
 */
import * as path from "node:path";
import { describe, expect } from "vitest";
import { readFile, fixtureTest as test } from "../../__testHelpers__/helpers.js";
import { WorkspaceScope } from "../../domain/workspace-scope.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { ProjectHost } from "../project/project-host.js";
import { tsMoveSymbol } from "./move-symbol.js";

const TSCONFIG = JSON.stringify({
  compilerOptions: { strict: true },
  include: ["src/**/*.ts"],
});

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe("ProjectHost.moveSymbol fallback scan", () => {
  test("skips files already in scope.modified before moveSymbol is called", async ({
    seedInlineFixture,
  }) => {
    // A file pre-recorded as modified must not be double-rewritten by the
    // fallback scan.
    const originalConsumer = 'import { add } from "../src/utils";\nconsole.log(add(1, 2));\n';
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/utils.ts": "export function add(a: number, b: number): number { return a + b; }\n",
      "tests/consumer.ts": originalConsumer,
    });
    const consumerPath = path.join(dir, "tests/consumer.ts");

    const compiler = new ProjectHost();
    const scope = makeScope(dir);
    // Pre-record consumer.ts as already modified (simulates the AST pass).
    scope.recordModified(consumerPath);
    await tsMoveSymbol(
      compiler,
      path.join(dir, "src/utils.ts"),
      "add",
      path.join(dir, "src/helpers.ts"),
      scope,
    );

    // Unchanged — the fallback scan must respect the pre-recorded entry.
    expect(readFile(dir, "tests/consumer.ts")).toBe(originalConsumer);
  });

  test("records nothing when no out-of-project files import the symbol", async ({
    seedInlineFixture,
  }) => {
    // No test files import add; the fallback scan should find nothing to rewrite.
    const dir = await seedInlineFixture({
      "tsconfig.json": TSCONFIG,
      "src/utils.ts": "export function add(a: number, b: number): number { return a + b; }\n",
    });

    const compiler = new ProjectHost();
    const scope = makeScope(dir);
    await tsMoveSymbol(
      compiler,
      path.join(dir, "src/utils.ts"),
      "add",
      path.join(dir, "src/helpers.ts"),
      scope,
    );

    expect(scope.modified).not.toContain(undefined);
    expect(scope.skipped).toEqual([]);
    expect(scope.modified.every((f) => f.includes(dir))).toBe(true);
  });
});
