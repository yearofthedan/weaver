# ts-morph internals

**Purpose:** Implementation gotchas for working with ts-morph and the TypeScript compiler object.
**Audience:** Engineers touching `src/ts-engine/project/project-host.ts`, `src/utils/ts-project.ts`, or any operation that calls into ts-morph directly.
**See also:** [architecture.md](../architecture.md) for the engine/operation design.

---

**Use `{ ts }` from `ts-morph` for ts-morph's own objects.**
The root export of the `typescript` package holds only its version. Types and values for ts-morph's objects come from `import { ts } from "ts-morph"`. The type check's compiler API comes from `typescript/sync`.

**`TsMorphEngine.getProjectForDirectory(dir)` vs `getProjectForFile(file)` — use the right one.**
`getProjectForFile(file)` calls `findTsConfigForFile(file)`, which walks up from `path.dirname(file)` — passing a directory path gives the parent's config (wrong). `getProjectForDirectory(dir)` calls `findTsConfig(dir)` directly, which starts from the directory itself. Use `getProjectForDirectory` when you have a workspace root, not a specific file.

**Module-level caches in `ts-project.ts` survive across tests — use unique `mkdtempSync` paths per test.**
`findTsConfig` stores results in a module-level `Map` that persists for the process lifetime. Tests that exercise the cache must use unique temporary directories (from `fs.mkdtempSync`) so earlier test runs don't pre-populate the cache for later ones. To test that the cache is *used*, mutate the filesystem between the two calls (delete the tsconfig after the first call) — the second call should still return the cached value.

**ts-morph source files never carry `impliedNodeFormat`, so NodeNext diagnostics are wrong — do not ask a ts-morph project for type errors.**
`@ts-morph/common`'s `DocumentRegistry` passes a bare `ScriptTarget` where `ts.createLanguageServiceSourceFile` accepts either that or a `CreateSourceFileOptions`; only the object form carries `impliedNodeFormat`. Every ts-morph source file therefore has it `undefined`, and under `module: NodeNext` TypeScript judges the whole project as CommonJS. That fabricates errors (TS1470 on `import.meta` in an ESM package) and — the dangerous direction — silently misses real ones (TS2835 on an extensionless relative import). It also flows into **module resolution**: a dual-published dependency resolves to its `require` condition where `tsc` picks `import`, so the module graph points at the wrong declaration file. Diagnostics are served from a separate TypeScript 7.1 process (`src/ts-engine/project/compiler-process.ts`) for this reason; find-references and rename still walk ts-morph's graph and still carry the resolution half.
There is no supported override — `ProjectOptions` exposes nothing that reaches source-file creation, and setting `impliedNodeFormat` after the fact makes things worse: the format changes but resolution does not, turning a wrong-member error into "cannot find module".


