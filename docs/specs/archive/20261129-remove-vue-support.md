# Remove Vue support

**type:** change
**date:** 2026-11-29
**tracks:** handoff.md # remove Vue support → docs/architecture.md

---

## Context

Vue support costs weaver a second compiler: `@volar/typescript` and `@vue/language-core` in the core, an SFC virtual-path layer (`.vue` → `.vue.ts`), a per-project service cache the daemon has to invalidate, and an engine whose extra surface the core fans out to (`makeRegistry`, `refreshWrittenFile`, `handlesFileExtension`). It is also the hardest part of the toolset to carry through the TypeScript 7 transition: TS 7 drops the classic compiler API Volar's `LanguageServiceHost` needs, which is why `renovate.json` pins `typescript` below 7 today. That complexity belongs with the Vue plugin that needs it, outside this repo, moving at Volar's pace rather than weaver's.

Our own queue agrees it is not carried cheaply. `docs/handoff.md` holds a group of entries whose subject is the Vue path alone — the Volar service lifecycle, `scan.ts`'s mutation measurement, `isVueProject`'s cost, `moveDirectory`'s aliased SFC imports, `VUE_EXTENSIONS` and the two `.vue` engine paths — and `handoff.md:285` records 71.9% for `plugins/vue/service.ts`, which escapes the default mutate set entirely.

## User intent

> **Prompt:** State the core intent — not the edge case, not the mechanism.

*As a developer using weaver on a TypeScript codebase, I want the tool scoped to the files it can actually analyse, so that a `.vue` path is rejected in its own terms instead of surfacing an internal error, and the effort behind the tool goes to the TypeScript path I do use.*

The maintainer's reason, from the session that asked for this: Vue support is hard to keep working, and that complexity belongs in a Vue plugin — one that can move with Volar for TS 7 — rather than in weaver's core.

## Relevant files

- `src/plugins/vue/` — 18 files, 5,384 lines (10 source, 8 test). Deleted outright.
- `src/daemon/language-plugin-registry.ts` (152 lines) — `languagePlugins`, `pluginCompilers`, `getPluginEngine`, `registerLanguagePlugin`, `clearLanguagePlugins` and the `createVueLanguagePlugin()` call at :152 go. `getTsMorphEngine`, the engine accessor, `invalidateFile` (:84), `refreshWrittenFile` (:103-108), `evictDiagnosticParse`, `evictAllDiagnosticParses`, `invalidateAll` stay.
- `src/daemon/dispatcher.ts` (468 lines) — import/type/re-export sites :30-53, the `EngineRegistry` parameter at :79, `makeRegistry(...)` at :412, and the `registry.projectEngine()` calls (:96-246, :428). Every operation's `pathParams` are declared in the `OPERATIONS` table at :85-260.
- `src/daemon/post-write-diagnostics.ts` (56 lines) — :29-36: refresh the engine directly and filter written files with `TYPECHECK_EXTENSIONS` instead of `engine.handlesFileExtension`.
- `src/daemon/daemon.ts` (375 lines) — :5 and :269-276: watch `TS_EXTENSIONS`.
- `src/utils/ts-project.ts` (128 lines) — `isVueProject` :66-121, `vueProjectCache`, and its reset at :125-128.
- `src/utils/extensions.ts` (38 lines) — `VUE_EXTENSIONS` :11-12.
- `src/utils/assert-file.ts` — where the rejection helper lands, beside `assertFileExists`.
- `src/ts-engine/types.ts` (235 lines) — `LanguagePlugin` :204, `EngineRegistry` :232, `handlesFileExtension` :123, and `.vue` doc comments at :78, :109, :120, :161-163, :173, :190, :205, :233.
- `src/adapters/schema.ts` — `getTypeErrors.file`'s describe at :162 (claims `.ts`/`.tsx` while the Vue engine accepted `.vue`) and `deleteFile.file`'s at :181 (lists `.vue`).
- Tests deleted: the 8 files in `src/plugins/vue/`; `src/daemon/dispatcher-vue-routing.test.ts`; the `.vue` describes in `post-write-diagnostics.test.ts`, `moveSymbol_volarCompiler.test.ts`, `moveDirectory_volarCompiler.test.ts`, `dispatcher-self-write.test.ts`, `daemon.integration.test.ts:309,356`, `extract-function.test.ts:183-350`; the Vue cases in `getTypeErrors.scenarios.yaml`, `moveFile.scenarios.yaml`, `replaceText.scenarios.yaml`, `setExport.scenarios.yaml`; the 5 `vue-*` fixtures and their rows in `src/__testHelpers__/fixtures/fixtures.ts:31-56`.
- Docs: `docs/architecture.md`, `docs/design-principles.md:39` (its framework example), `docs/handoff.md` (the current-state map at :95-105, :147, :150, :163 plus the Vue/Volar entries), `docs/commands/README.md` (matrix and footnotes), the 12 `docs/commands/*.md` pages, the 12 `docs/internals/*.md` pages, `docs/reference/error-codes.md` (its `NOT_SUPPORTED` example), `docs/tech/volar-v3.md` (deleted), `docs/README.md:36`, `README.md:17`, `CONTRIBUTING.md:5`, the three `.claude/skills/weaver-*/SKILL.md`, and `package.json` (deps :69-70, :88; keywords :14, :17).

### Red flags

- `src/operations/getTypeErrors.test.ts` is 695 lines and `src/ts-engine/engine.test.ts` 513 — past the "over 500, mixed responsibilities almost always" signal in `docs/code-standards.md`. Their Vue describes come out with this change; nothing new lands in either. Confirm both end up shorter, and leave them alone otherwise (length alone never justifies a split).
- `src/daemon/dispatcher.ts` is touched in ~16 places but is not restructured: the `registry` parameter becomes one engine accessor. Keep the change local rather than extracting a dispatch layer to host it.
- **Layer-fit, per unit of verification.** The rejection is a pure function of an extension: unit-test the helper directly, no I/O. Its wiring — that every compiler-backed command's source path reaches it — is one `dispatchRequest` smoke test per wiring shape: `get-type-errors` (diagnostics) and `rename` (refactor). The Vue cases deleted from `getTypeErrors.scenarios.yaml` and `moveFile.scenarios.yaml` are not rewritten in those files.

## Value / Effort

- **Value:** a developer on a TypeScript codebase gets a tool whose answers and errors cover the files it can analyse: a `.vue` path is rejected by name instead of returning `INTERNAL_ERROR` with `Could not find source file` and a stack (`docs/handoff.md:187`, measured 2026-09-19). A workspace that happens to contain `.vue` files stops selecting a different engine for its `.ts` files, and the maintenance effort that Volar consumes — including the TS 7 blocker it carries — goes away with it.
- **Effort:** 5,384 lines deleted, 10 source files deleted and 9 modified, 3 dependencies and the lockfile, ~40 doc files. No new infrastructure: one small pure helper is the only added logic. The cost is doc and test surgery, not code.

## Behaviour

Acceptance criteria as concrete **input → output** statements.

- [ ] Given `weaver get-type-errors '{"file":"src/App.vue"}'` in a workspace whose tsconfig matches no `.vue` file, the response is `{ "status": "error", "error": "NOT_SUPPORTED", … }` whose message names `src/App.vue` and carries no `stack` field. Today this is `INTERNAL_ERROR` with `Could not find source file: …` and a stack (`docs/handoff.md:187`).
- [ ] Given a `.vue` path in a source-file parameter of each compiler-backed command — `rename.file`, `moveFile.oldPath`/`newPath`, `moveSymbol.sourceFile`/`destFile`, `extractFunction.file`, `setExport.file`, `findImporters.file`, `findReferences.file`, `getDefinition.file`, `getTypeErrors.file`, `deleteFile.file` — the response is `NOT_SUPPORTED` naming that path, and no file on disk changes. One test parameterised over those commands, driven from the `OPERATIONS` table.
- [ ] Given a `.vue` path in a workspace whose tsconfig *does* match `.vue` files, the response is the same `NOT_SUPPORTED`: the answer does not depend on the include set. The rule is a case-insensitive allowlist over `TS_EXTENSIONS` — every member is accepted, `.vue` and an extensionless path are rejected with a message naming the caller's path and the accepted extensions, and a path whose name merely contains `vue` (`src/vue.ts`) is accepted. Existence is asserted first, so a missing `.vue` path answers `FILE_NOT_FOUND`.
- [ ] Given a workspace whose tsconfig include set matches a `.vue` file, that file is invisible to every operation: `rename` of a symbol in `src/utils.ts` modifies only the `.ts` file, `moveFile` reports no `.vue` path and leaves the SFC's bytes unchanged, `findImporters` lists no `.vue` path, `deleteFile` reports no `.vue` path, and a project-wide `getTypeErrors` returns the same diagnostics as the identical project without the SFC. All five are focused `dispatchRequest` tests; no scenario file carries these cases.
- [ ] Given a `.vue` path in `replaceText.edits[].file` or in `searchText`, the operation proceeds as before: text operations are language-agnostic and do not consult a compiler.
- [ ] Given `moveDirectory` (whose `oldPath`/`newPath` are directories) and `getTypeErrors.tsconfig` (a config path), the rule does not apply.

## Structural criteria

- [ ] `src/plugins/` does not exist.
- [ ] `rg -i 'volar' src` and `rg '@vue/' src` return nothing; `.vue` appears in `src/` only in the new rejection helper's tests and their fixture paths.
- [ ] `package.json` has no `@volar/*` or `@vue/*` dependency and no `vue`/`volar` keyword; `pnpm-lock.yaml` resolves neither.
- [ ] `Engine` (`src/ts-engine/types.ts`) declares no `handlesFileExtension`; `LanguagePlugin` and `EngineRegistry` are gone; no module under `src/daemon/` registers a plugin.
- [ ] `VUE_EXTENSIONS` is gone; `TS_EXTENSIONS` and `TYPECHECK_EXTENSIONS` are unchanged.
- [ ] `docs/tech/volar-v3.md` is deleted; `docs/commands/README.md` carries no Vue column and no Vue bullet; `rg -i 'vue|volar' docs --glob '!docs/specs/archive/**' --glob '!docs/handoff.md'` returns nothing; `README.md`, `CONTRIBUTING.md` and `.claude/skills/weaver-*/SKILL.md` do not mention `.vue`.
- [ ] `getTypeErrors.file`'s describe names the extensions it accepts; `deleteFile.file`'s names no `.vue`.

## Interface

No new command, parameter or response field.

- **Error:** the existing `NOT_SUPPORTED` code (`src/domain/errors.ts`). Message shape: `Not a supported source file: <path> — weaver handles .ts, .tsx, .mts, .cts, .js, .jsx`. The path is the one the caller supplied, as in `FILE_NOT_FOUND`'s message.
- **What it contains:** a fixed sentence plus the caller's path. No file content, no absolute host path beyond what the caller sent.
- **Bounds:** the rule is a case-insensitive set membership test on one extension; no length, collection or numeric bound is involved.
- **Zero/empty case:** an operation with no source-file parameter (`searchText`), a directory parameter (`moveDirectory`), or a config path (`getTypeErrors.tsconfig`) never consults it.
- **Adversarial:** `App.VUE` takes the same path (the extension is lowercased before comparison). Existence is asserted first, so a missing `.vue` path still answers `FILE_NOT_FOUND`.

## Open decisions

Resolved while drafting, recorded so the implementation does not reopen them.

- **Does the `Engine` port survive?** Keep it. One implementation remains, but `Engine` is the seam every operation takes; collapsing it onto `TsMorphEngine` rewrites every operation signature for no user-visible gain. Ruled out: deleting the port, and keeping a replacement seam "for the next framework".
- **Where does the rejection live?** One exported helper in `src/utils/assert-file.ts`, called from `src/daemon/dispatcher.ts` for each compiler-backed command's source-file parameters, before any engine call. Ruled out: a guard inside each engine method (one rule reached by many paths), and reusing `FILE_NOT_FOUND` (it is not what happened).
- **How wide is the rule? Settled: an allowlist over `TS_EXTENSIONS`.** A source path is accepted only when its extension is one weaver's engine can analyse, so `.vue` and an extensionless path both answer `NOT_SUPPORTED`. `searchText`/`replaceText` are language-agnostic by design and legitimately serve `.md`, `.css` and other text, so they are exempt; `moveDirectory`'s parameters are directories and `getTypeErrors.tsconfig` is a config file, and both declare roles (`opaque`, `tsconfig`) that skip the extension check.
- **How is tsconfig existence checked? Settled: `assertTsConfigFile` in `src/utils/assert-file.ts`.** Any path declared with the `tsconfig` role must exist and not be a directory, or the call answers `FILE_NOT_FOUND` before the operation runs. Ruled out: leaving the config path unchecked and letting tsconfig discovery report a missing config from inside the engine.
- **Does the registry module keep its name?** No — `src/daemon/engine-provider.ts`. Importers to update: `dispatcher.ts:33`, `daemon.ts:15`, `self-write-state.ts:3`, `src/__testHelpers__/test-cleanup.ts:2`.
- **Does this spec build the seam for an external Vue plugin?** No. Vue support, if it returns, arrives through TypeScript's own SFC support rather than a second engine, so there is no seam to shape now and none should be built ahead of it. Ruled out: keeping `LanguagePlugin`/`EngineRegistry` with nothing registered, and a plugin seam sized for an implementation nobody has written.
- **Do the archived Vue specs move?** No. `docs/specs/archive/**` is a dated record and stays as written; `docs/tech/volar-v3.md` documents live code, so it is deleted.

## Security

- **Workspace boundary:** unaffected — the new check runs before any read or write and can only remove file accesses; `isWithinWorkspace` continues to run where it does today.
- **Sensitive file exposure:** unchanged; no new read path. The removal deletes the SFC scan, which was a reader of `<script>` blocks.
- **Input injection:** the message interpolates a caller-supplied path, exactly as `FILE_NOT_FOUND` does; no new value reaches the filesystem or a shell, and nothing bypasses the existing boundary check.
- **Response leakage:** the message echoes the path the caller sent and no file content; deleting the Volar path removes the one place where `.vue` script text could reach a diagnostic response.

## Edges

- Existence first, then extension: a missing `.vue` path answers `FILE_NOT_FOUND`, an existing one `NOT_SUPPORTED`.
- A `.vue` move destination is rejected by the same rule, and the rejection precedes any write, so a `.ts` → `.vue` move leaves the tree untouched (compute before mutate).
- `.vue` files elsewhere in a workspace stay as invisible as they are today in a TS-only project — a non-TS file, not a `filesSkipped` entry. Nothing new is reported about them.
- Losing Vue is breaking for consumers: the landing commit carries `!`, release-please cuts `0.2.0`, and the README stops claiming Vue.
- Handoff entries whose subject is Vue/Volar are removed with the code. An entry whose subject survives keeps the entry with its Vue clause dropped — `MoveFileActionResult` "returned through two engines and read by nobody" is the worked example: one engine remains, and the Vue implementation clause goes with it.
- `docs/commands/move-file.md:53` claims cross-type `.ts` ↔ `.vue` moves are rejected, and no source enforces it (a text search for the notion finds only docs). That sentence goes with the Vue rows rather than becoming a new rule.

## Done-when

- [ ] All ACs verified by tests
- [ ] Mutation score ≥ threshold for the touched source files (`src/daemon/dispatcher.ts`, `src/daemon/post-write-diagnostics.ts`, `src/daemon/engine-provider.ts`, `src/utils/assert-file.ts`, `src/utils/ts-project.ts`, `src/utils/extensions.ts`) — scored with a targeted run (`pnpm test:mutate:file <path>`), because `src/operations/**` and `src/ts-engine/**` are commented out of `stryker.config.mjs`'s mutate array and `plugins/**` was never scored, so `pnpm check` measures none of it
- [ ] `pnpm check` passes (lint + build + tests + typechecks)
- [ ] `/review-changes` run over the whole change and its findings applied
- [ ] No touched source or test file exceeds the hard flag in `docs/code-standards.md`; `getTypeErrors.test.ts` and `ts-engine/engine.test.ts` shrink rather than split
- [ ] Docs updated: `docs/architecture.md`, `docs/commands/README.md` and the 12 command pages, the 12 internals pages, `docs/reference/error-codes.md` (its `NOT_SUPPORTED` example names a Vue case today), `docs/design-principles.md:39`, `docs/README.md`, `README.md`, `CONTRIBUTING.md`, the three shipped `.claude/skills/weaver-*/SKILL.md`; `docs/tech/volar-v3.md` deleted; `docs/specs/archive/**` untouched
- [ ] `docs/handoff.md`: this entry removed as completed, the current-state map cleaned (:95-105 registry line and `plugins/` block, :147 `VUE_EXTENSIONS`, :150 `isVueProject`, :163 `vue-project` fixture), and the Vue/Volar entries removed
- [ ] Tech debt discovered during implementation added to `docs/handoff.md` as `[needs design]`
- [ ] Spec moved to `docs/specs/archive/` with an Outcome section appended

## Outcome

**Deviations from the plan:**
- The rejection rule is an allowlist over `TS_EXTENSIONS`, not a `.vue` check: a source path is accepted only when its extension is one the engine can analyse, so `.vue` and an extensionless path (`Makefile`) both answer `NOT_SUPPORTED`. It removes the last Vue-shaped string from production source and needs no format-specific knowledge.
- tsconfig existence gained a home — `assertTsConfigFile` in `src/utils/assert-file.ts`, called from the dispatcher's role loop rather than a second lookup of a declaration the loop had already walked.
- `docs/tech/volar-v3.md` was deleted rather than archived: it documented live code, so it is not a dated record.
- The two watcher integration test files no longer open their assertion window with a fixed 150 ms sleep; they await `WatcherHandle.ready`, which resolves on chokidar's `ready`. That is preventive: the intermittent extra callback they were seeing is queued in `docs/handoff.md` as `[needs investigation]`, with one mechanism already disproven by measurement.

**Mutation testing** (targeted `pnpm test:mutate:file` runs, 2026-11-29): `assert-file.ts` 100% (17 mutants), `extensions.ts` 100% (3), `ts-project.ts` 100% (18 killed, 3 timeouts), `engine-provider.ts` 100% (14), `post-write-diagnostics.ts` 100% (21), `dispatcher.ts` 97.52% (118 killed, 3 reported survivors). Of the three survivors: `:421` is a kill Stryker's vitest runner does not credit — applying the mutant by hand fails three tests in `dispatcher-post-write-diagnostics.test.ts` — and `:345`'s only observer is `daemon.integration.test.ts`, which the mutation lane excludes as a subprocess test. Both are recorded in `docs/tech/mutation-testing.md`. `:281` was a real gap, closed by a test in `src/daemon/dispatcher.test.ts` and proven by applying that mutant by hand.

**End-to-end verification:** the built CLI, in a temp workspace holding both files, answers `get-type-errors '{"file":"src/App.vue"}'` with `{"status":"error","error":"NOT_SUPPORTED","message":"Not a supported source file: … — weaver handles .ts, .tsx, .mts, .cts, .js, .jsx"}` and no `stack`, while the same workspace's `.ts` file answers `{"status":"success","diagnostics":[],"errorCount":0,"truncated":false}`.

**Review:** five independent lenses over the code commits, plus a verification pass over the rewritten docs that checked every path, symbol, extension list and response shape against the source. Findings applied, including two test gaps, a one-shot listener, and ten stale doc claims.

**Surprises:**
- A Stryker `Survived` verdict is not evidence of a test gap on this repo's vitest lane: applying the mutant by hand is what settles it.
- The docs sweep needed a second, independent pass — ~40 files rewritten by one agent still held a renamed interface, a diagram edge pointing at a node the diagram never defines, and paths under `src/compilers/`, which does not exist.
