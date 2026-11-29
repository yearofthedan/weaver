import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { test as baseTest } from "vitest";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

export const FIXTURES = {
  simpleTs: {
    name: "simple-ts",
    desc: "Two TS files (main, utils) + test importing across src/ boundary",
  },
  tsErrors: {
    name: "ts-errors",
    desc: "Mixed error types: basic TS2345, chained diagnostics, 102+ TS2322 in many-errors",
  },
  ts100Errors: { name: "ts-100-errors", desc: "Single file with exactly 100 TS2322 errors" },
  deleteFileTs: {
    name: "delete-file-ts",
    desc: "Barrel re-export + type-only import + out-of-project importer of target.ts",
  },
  crossBoundary: {
    name: "cross-boundary",
    desc: "Two directories (consumer + workspace), ESM .js extensions, tsconfig spans both roots",
  },
  multiImporter: {
    name: "multi-importer",
    desc: "One symbol (add) imported by two independent consumers (featureA, featureB)",
  },
  moveDirTs: {
    name: "move-dir-ts",
    desc: "Nested utils/{a,b,nested/c} with sibling imports, no ESM extensions",
  },
  moveDirTsEsm: {
    name: "move-dir-ts-esm",
    desc: "Same topology as moveDirTs but with .js ESM extensions and nodenext resolution",
  },
  moveDirSubproject: {
    name: "move-dir-subproject",
    desc: "Subproject (pkg/) with own tsconfig, root tsconfig excludes it",
  },
} as const satisfies Record<string, { name: string; desc: string }>;

export type FixtureName = (typeof FIXTURES)[keyof typeof FIXTURES]["name"];

/**
 * Vitest `test` with two body-level helpers that seed a fresh per-test temp
 * dir and return its absolute path:
 *
 * ```ts
 * test("inline files", async ({ seedInlineFixture }) => {
 *   const dir = await seedInlineFixture({ "tsconfig.json": "...", "src/a.ts": "..." });
 * });
 *
 * test("from a named fixture", async ({ seedNamedFixture }) => {
 *   const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
 * });
 * ```
 *
 * Both helpers write into the same per-test dir, so they compose — later
 * writes overwrite earlier ones at the same path. The dir is removed after
 * the test regardless of which helpers ran.
 *
 * The bare `dir` fixture remains available for the rare test that wants a
 * fresh empty temp dir without seeding any files.
 */
export const fixtureTest = baseTest.extend<{
  dir: string;
  seedNamedFixture: (name: FixtureName) => Promise<string>;
  seedInlineFixture: (files: Record<string, string>) => Promise<string>;
}>({
  dir: async ({}, use) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-"));
    await use(dir);
    fs.rmSync(dir, { recursive: true });
  },
  seedNamedFixture: async ({ dir }, use) => {
    await use(async (name) => {
      fs.cpSync(path.join(__dirname, name), dir, { recursive: true });
      return dir;
    });
  },
  seedInlineFixture: async ({ dir }, use) => {
    await use(async (files) => {
      for (const [rel, content] of Object.entries(files)) {
        const abs = path.join(dir, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, content);
      }
      return dir;
    });
  },
});

