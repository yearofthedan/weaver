# Mutation testing

**Purpose:** Stryker config, known surviving mutants, and hard-won lessons for weaver's mutation test suite.
**Run:** `pnpm test:mutate` (full run).
**See also:** [quality.md](../quality.md) for overall testing strategy.

---

## Configuration

Use [Stryker](https://stryker-mutator.io/) with vitest (`pnpm test:mutate`) to validate assertion quality. Mutation testing answers "would my tests catch it if this line were wrong?" — a fundamentally different question from coverage.

- **Scope:** `src/utils/**`, `src/domain/**` and `src/ports/**` — Tier 1 in `stryker.config.mjs`, with `src/ts-engine/**`, `src/operations/**` and `src/adapters/**` left out, as its `shortcut:` comment says. `__testHelpers__` and `*.test.ts` are excluded outright. Fourteen files, 636 mutants as of 2026-09-12.
- **Never mutate test files.** A mutant inside a test's own assertions has nothing covering it, so it survives however good the suite is — the score falls without that meaning anything about the code. Test files also hold nearly every static mutant, because a `describe` body runs at import time, and Stryker reloads the module and reruns the whole suite for each one. Evidence, 2026-09-12: with `*.test.ts` in scope a CI run took 84 minutes and scored 65.61% — source files at 96–100%, thirteen test files at 33–72% — and 143 of the run's 148 static mutants sat in test files. Excluding them cut the scope from 27 files and 2631 mutants to 14 and 636.
- **Don't add to `pnpm check`** — a full run is minutes to tens of minutes depending on how much the incremental cache covers, and a cold one is far longer. CI runs it on push to main; run it locally periodically or before releases.
- **`disableTypeChecks: false` is required.** The default (`true`) prepends `// @ts-nocheck` to files in Stryker's sandbox, shifting line numbers and breaking any test that asserts on line/col positions.
- **Expect noise from:** string-heavy operations where Stryker's `StringLiteral` mutations produce equivalent mutants (excluded via config). `ArrayDeclaration` mutations are also excluded — replacing an entire constant array with `[]` is a massive structural change that code review catches; individual-entry mutations were already excluded via `StringLiteral`.
- **Target mutation score:** 80%+ on scoped modules. Below 60% indicates real assertion gaps worth fixing. `break` threshold in CI is set to 75 (floor, not target).
- **Current score:** Run `pnpm test:mutate` — scores are not tracked in docs to avoid stale data.

**Scoping a run to a single file:** use the `--mutate` flag:
```bash
stryker run --mutate 'src/operations/rename.ts'                 # one file
stryker run --mutate 'src/foo.ts,src/bar.ts'                    # multiple — comma-separated in ONE flag
stryker run --mutate 'src/operations/rename.ts:68-70'           # line range — fastest feedback
```
This overrides the `mutate` array from the config. Useful when checking mutation score for touched files without running the full suite. There is **no `--include` flag** — passing it fails with `too many arguments for 'run'`. **Repeated `--mutate` flags do not accumulate** — the last one wins (observed on Stryker 10.0.0), so the comma form above is the only way to select several files in one run. Brace expansion (`scenario-{a,b}.ts`) is not expanded either — it matches nothing and the run instruments zero files.

**Re-run with `--force` after adding tests — but always scope it.** `--force` ignores the incremental cache and re-runs *every mutant in scope* — it forces a full rebuild of the incremental file, not a targeted re-check. After adding tests, the cache may still report a now-killable mutant as `survived` because it reuses the prior result; `--force` rebuilds it. Always combine with `--mutate` so you rebuild only the touched file — `pnpm test:mutate:file src/foo.ts --force`. Never `--force` a bare `pnpm test:mutate`: that re-runs the entire hours-long suite, defeating the cache.

**A scoped run reprints every other file's report entry from the incremental cache, including entries from an older run.** The report is the cache's union, not the run's scope: `pnpm test:mutate:file a.ts` re-tests `a.ts` and reprints the rest from cache. Read a file's rows only when the run named that file. The tell is an entry with no mutants for a line you know branches.

**A scoped run's score is not trustworthy as a file's final verdict — confirm with one full-lane run.** Observed 2026-07-26: consecutive scoped runs reported `eval/harness/case-lane.ts` at **100%**, while a full `pnpm test:mutate:eval` scored the same file at **75%** — 6 survivors and 8 `NoCoverage` mutants, on the same 56-mutant total. The discrepancy was not traced to a specific cause (cache reuse is the obvious suspect, but it was not isolated), so treat it as a standing caution rather than a known mechanism: scoped runs are the fast feedback loop, and the full lane is what decides a file is done. The eval lane takes ~20s, so there is no excuse for skipping it there.

**The incremental caches are not tracked — fetch them with `pnpm mutate:cache`.** CI publishes `reports/stryker-incremental.json` and `reports/stryker-eval-incremental.json` as artifacts on every push to main, and the script pulls the newest of each. A miss is not fatal: the run rebuilds from scratch, slower but not wrong. Your results stay local; CI's stay shared. `pnpm session:start` does this along with getting onto an up-to-date main.

**`vitest.related: true` hangs the dry run — do not enable it.**
Measured 2026-09-12 against a fixed 394-mutant, four-file scope: with `related: false` the initial test run completes in 108s, and with `related: true` it never completes — `DryRunExecutor` gave up after 16m40s with `Initial test run timed out!`, so the run produced no score at all. This supersedes an earlier note calling it "harmless and may help slightly"; it is not harmless. The cause was not isolated, so treat the timeout as the observed behaviour rather than a known mechanism.

**The incremental cache is keyed on source text alone — a config or Stryker upgrade does not invalidate it.**
`incremental-differ.js` compares only the source of each source and test file (`performFileDiff(oldFile.source, currentFileSource, ...)`). There is no Stryker version check and no config hash, and the `schemaVersion` field the reporter writes is never read back. So narrowing the `mutate` array or bumping Stryker leaves every prior verdict in place: observed 2026-09-12, the tracked cache still held `src/daemon/*` and `src/ts-engine/*` entries from a broader scope that is now commented out, across a v9 to v10 upgrade. Delete the incremental file after either kind of change — a stale entry reports a cached verdict as if it were fresh, which is the one case where the cache gives you an unearned green.

**Concurrency is a weak lever; the dry run is the fixed cost.**
Measured 2026-09-12 on the same 394-mutant scope (8 performance cores, 16 GB):

| `concurrency` | Dry run | Mutation phase | Total | Peak RSS |
|---|---|---|---|---|
| 2 | 109s | 189s | 300s | 2.7 GB |
| 4 | 108s | 146s | 257s | 4.4 GB |
| 6 | 108s | 137s | 248s | 6.0 GB |

The dry run runs the full suite (1401 tests) to build the `perTest` coverage map and does not parallelise, so it is flat regardless of `concurrency` and is paid once per invocation. The mutation phase scales only 1.38x for 3x the workers. A worker peaks around 1.4 GB, so concurrency above 4 approaches the memory ceiling on a 16 GB machine with an editor open, and the CI runner's 4 vCPUs cap it there anyway.

**Batch files into one `--mutate` — it beats any concurrency change.** Because the dry run is per-invocation, three files run one at a time cost 3 x 108s of dry run before a single mutant is tested; the same three comma-separated in one run cost it once.

**Stryker `testFiles` negation patterns (`!`) are silently broken.**
`FileMatcher` calls `path.resolve(pattern)`, turning `!tests/foo.test.ts` into `/abs/path/!tests/foo.test.ts` — the `!` becomes a literal filename character, so the exclusion never fires. Use a separate vitest config (`vitest.stryker.config.ts`) with `exclude:` arrays instead. Vitest's glob processing handles negation correctly.

**`CI=1` is always set in the dev container — don't use it to detect "local".**
Use an explicit env var (e.g. `STRYKER_RELATED=false`) and two named scripts (`test:mutate` / `test:mutate:ci`) instead.

**Stryker JSON reporter must be explicitly enabled.**
The config must list `json` in `reporters` and configure `jsonReporter.fileName`. It is not on by default. Required for the `mutation-triage` skill to parse structured output.

**`.pnpm-store` must be in `ignorePatterns`.**
The dev container keeps pnpm's content-addressed store at `/workspaces/weaver/.pnpm-store`. Stryker's sandbox copy resolves symlinks and fails with `ENOENT` when link targets don't exist in the sandbox (e.g. stale worktree symlinks in `.pnpm-store/v10/projects/`). Adding `".pnpm-store"` to `ignorePatterns` excludes it from the copy.

**The sandbox has no `dist`, so a test that runs the built CLI must be an `*.integration.test.ts`.**
`dist` is in `ignorePatterns`, and `vitest.stryker.config.ts` excludes `*.integration.test.ts`. Any other test that reaches `dist` fails the dry run, and Stryker then tests no mutants. That covers an operation subcommand with no daemon already running, because `ensureDaemon` spawns the daemon from `dist/adapters/cli/cli.js`. A test that starts the daemon itself with `spawnAndWaitForReady` runs `src` through tsx and is safe. To check a new test, run `pnpm exec stryker run --dryRunOnly --mutate 'src/utils/**/*.ts'`.

**A scoped before/after comparison needs three flags, and two of them are easy to get wrong.**
Measuring whether a change cost coverage means running the same set of files before and after. `--mutate "a.ts,b.ts"` selects them, but:
- **`--incremental` has no negation.** The config sets `incremental: true`, so a second run reads the cache and reports the first run's numbers. Use `--force` to re-run every mutant.
- **Point `--incrementalFile` at a scratch path.** A scoped run writes its partial results over the tracked full-project cache otherwise, so the next `pnpm test:mutate` starts from a cache that knows about six files.
- **Use a fresh scratch path per run (or add `--force`).** Reusing one scratch file across targeted runs merges stale verdicts back into scope: the incremental differ pulls cached mutants into later runs even when their file is no longer in the current `--mutate` glob, reporting pre-test-addition verdicts as if they were fresh. Observed 2026-08-29: a second targeted run reported a file at byte-identical score after new tests were added, because its mutants were cached `survived` from the first run.
- **`--jsonReporter.fileName` is not a CLI option** — Stryker exits with `error: unknown option`. The json path comes from the config file only. Piping through `tee` masks this, because the pipeline's exit status is `tee`'s, so a run that produced nothing still looks like it passed. Check the log has content, not just that the command returned.

Compare the survivor *positions*, not the headline score. Two runs can both read 95.10% with a different mutant surviving in each, and a score that holds is not evidence on its own — see [code-standards § Layer fit](../code-standards.md) on why mutation parity does not license deleting a test.

**Never run `pnpm check` while a mutation run is in flight.**
`pnpm check` runs `rm -rf dist && tsc` and the full test suite. Two heavy vitest jobs on one machine kill the Stryker run part-way, silently — it stops mid-progress rather than reporting an error. Sequence the work: finish the run, read the numbers, then check.

**Kill stryker processes before cleaning `.stryker-tmp`.**
Stryker's sandbox directories (`.stryker-tmp/sandbox-*`) can't be removed by `rm -rf` while worker processes still have them open. Run `pkill -f stryker` and wait a moment before cleaning. Stale sandboxes also cause Biome to error with "Found a nested root configuration" — run `rm -rf .stryker-tmp` before `pnpm check`.

## Triaging survivors

The dev-skills `mutation-triage` skill classifies survivors. It asks for a scope, a report path, an accepted-survivors list, and where to record a noise survivor. Weaver records a noise survivor in its lane's known-survivors section, the last column below:

| Lane | Report | Targeted run | Accepted survivors |
|---|---|---|---|
| src | `reports/mutation/mutation.json` | `pnpm test:mutate:file <path>` | [Known surviving mutants](#known-surviving-mutants-current) |
| eval | `reports/mutation-eval/mutation.json` | `pnpm test:mutate:eval:file <path>` | [Eval harness — known surviving mutants](#eval-harness--known-surviving-mutants) |

The incremental caches (`reports/stryker-incremental.json`, `reports/stryker-eval-incremental.json`) are untracked: CI publishes them and `pnpm mutate:cache` fetches them.

---

## Eval harness lane

`pnpm test:mutate:eval` runs a separate Stryker lane (`stryker.eval.config.mjs` / `vitest.stryker.eval.config.ts`) over `eval/harness/**/*.ts` — the branching logic behind the agentic eval harness (case-table resolution, grading, the agentic loop, frontmatter parsing). `pnpm test:mutate:eval:file <path>` scopes to one file, same pattern as the src lane.

- **Own incremental cache:** `reports/stryker-eval-incremental.json` — running one lane never invalidates the other's cache.
- **Own report directory:** `reports/mutation-eval/`.
- **Own vitest sandbox config:** `vitest.stryker.eval.config.ts` includes `eval/**/*.test.ts` and excludes `eval/cases/**/*.llm.test.ts` — those cases need the hosted model endpoint, unavailable in Stryker's sandbox.

**Sandbox retains `src/` and `.claude/skills/`, unlike the src lane.** Eval unit tests import `OPERATION_SPECS` from `src/adapters/daemon/server/operation-specs.js`, and `skill-file.test.ts`/`context.test.ts` read the shipped `SKILL.md` bodies verbatim. The eval config's `ignorePatterns` therefore omits `src`, `eval`, and `.claude` wholesale — it only excludes `.claude/agent-notes` and `.claude/agent-memory`, which are session-local and not part of the shipped product.

**`eval/harness/clutter.ts` and `eval/harness/tools.ts` are excluded from the `mutate` array.** Both are content fixtures, not logic: `clutter.ts` builds decoy prompt text for the agentic loop, `tools.ts` defines static tool schemas. Their surviving `ObjectLiteral`/`BlockStatement` mutants (`{...} → {}`, function body → `{}`) replace prompt text or schema objects that no assertion is meant to pin by design — no test should break because a decoy prompt's wording changed. Including them drags the score down on unkillable noise without covering any real branch.

**Current score:** Run `pnpm test:mutate:eval` — scores are not tracked in docs to avoid stale data.

### `eval/cases/cases.ts` is outside the lane's `mutate` array

The `mutate` array is `eval/harness/**/*.ts` only — `eval/cases/cases.ts` is never mutated by a bare `pnpm test:mutate:eval`. Scope a run to it explicitly (`pnpm test:mutate:eval:file eval/cases/cases.ts`) when its own logic (`validateObservational`, the `is*Case` predicates) changes.

**A scoped run poisons the next bare run's headline score.** Stryker merges the incremental cache into the report, so once a `--mutate eval/cases/cases.ts` run has written that file's results, a later bare `pnpm test:mutate:eval` prints a `cases.ts` row and folds its ~50% into the total — for a file the bare run never mutated. Read the per-file rows, not the total, after any scoped run; `--force` re-measures rather than trusting the cache.

A scoped run scores this file low (~50%) for two structural reasons, neither of which is a real assertion gap:

- **The `CASES` array is data, not logic.** Its `ObjectLiteral` survivors (`expect: {...} → expect: {}`, `seed: {...} → seed: {}`) are the same class already excluded for `clutter.ts`/`tools.ts` — no test is meant to pin the case table's own content.
- **A mutation that makes `validateObservational` throw for real (valid) entries in the `CASES` table crashes the module at import time, and that crash is not reliably reported as a killed mutant.** `validateCases(CASES)` runs eagerly at module scope, before any `it()` body executes. Confirmed by hand twice: flipping `if (marker.models.length === 0)` to `!== 0` — reported Survived — makes `vitest run --config eval/vitest.config.ts eval/cases/cases.test.ts` fail with `Test Files 1 failed`, `Tests no tests`, throwing from `validateCases` at line 148's module-scope call. Reverting `if (!marker) return;` to `if (false) return;` fails the same way with a `TypeError`. Both are real, observable differences from the unmutated baseline. Stryker's vitest-runner does not convert that collection failure into a "killed" status; feeding a crafted case through the exported `validateCases` still correctly kills any mutation that doesn't also crash the eager pass over `CASES` (e.g. `if (!marker) return;` → `if (true) return;` is killed — it silently no-ops rather than throwing at import). Do not chase this category by restructuring the eager validation; verify by hand (mutate the line, run the plain test file, confirm it goes red) instead of trusting the scoped report for these specific lines.

### Eval harness — known surviving mutants

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `assertions.ts` | `isAnyWeaverInvocation`'s trailing `\S+` → `\S` (line 48) | `.test()` only checks whether a match exists, not its extent. Both quantifiers require at least one non-whitespace character to be present after `weaver\s+`; there is no input where one matches and the other doesn't, since neither cares how many characters follow. |
| `assertions.ts` | `parseJsonArgument`'s final `catch { return undefined; }` emptied (line 230) | It's the last statement in the function. An empty catch and an explicit `return undefined` are identical — a function that falls off its end implicitly returns `undefined` in JS. |
| `context.ts` | `parseSkillFrontmatter`'s `name:`/`description:` regexes, `\s+` → `\s` (lines 38–39) | The captured group is always passed through `.trim()` before use (`nameMatch[1].trim()`). Any leading-whitespace difference the shorter quantifier introduces is erased by `trim()`, and both quantifiers require ≥1 whitespace character, so there's no zero-space input to exploit the difference either. |
| `context.ts` | Same regexes, trailing `$` dropped (lines 38–39) | `(.+)` in non-dotall mode can never match across the line's `\n` — the capture is already bounded by the next newline regardless of whether `$` is present. Removing `$` changes nothing observable. |
| `grade.ts` | `isMutatingCompetitor`'s `subcommand !== undefined &&` clause replaced with `true` (line 43) | `SUBCOMMAND_MUTABILITY` has no entry for the string `"undefined"` (the key a literal `undefined` coerces to on bracket access), so when `subcommand` is `undefined` the third clause — `SUBCOMMAND_MUTABILITY[subcommand] === "mutating"` — already evaluates to `undefined === "mutating"` → `false`, independent of the first clause. Verified by hand-applying the mutation and running the full `grade.test.ts` suite (31 tests, all pass unchanged); no constructible input diverges. |

---

## Known surviving mutants (current)

Fixed gaps are removed. Remaining survivors by category:

**`adapters/daemon/freshness` (scoped run 2026-12-24: `disk-stamps.ts` 96.30%, `self-write-ledger.ts` 94.44%):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `disk-stamps.ts`, `self-write-ledger.ts` | `catch { return undefined; }` emptied to `{}` in `stampOf` and `digestOf` | Equivalent: a function that falls off the end of an empty `catch` also returns `undefined`. |
| `self-write-ledger.ts` | `if (oldest !== undefined)` → `if (true)` in the cap eviction | Equivalent: the branch only runs once the map holds more than the cap, so its first key is never `undefined`. The check exists for the type of `keys().next().value`. |

**`ensure-daemon.ts` (scoped run, 73.02%):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `ensure-daemon.ts` | `buildVerified = false → true` in stale-socket cleanup | Intermediate state. After cleanup, the `if (isDaemonAlive)` block is skipped and `spawnDaemon` runs unconditionally; whether `buildVerified` is true or false at that point doesn't change observable behavior for the current call. |
| `ensure-daemon.ts` | `buildVerified = false → true` / `true → false` assignments inside version-mismatch and version-match branches | Same class — intermediate assignments between two unconditional fall-throughs. Not observable without exporting `buildVerified`. |
| `ensure-daemon.ts` | `callDaemon(sockPath, {} , ...)` — ping request body emptied | Test servers respond based on version number, not request format. Not observable within the unit-test boundary; the daemon validates the method field in integration. |
| `ensure-daemon.ts` | `stopDaemon(absWorkspace, { fs })` — options object emptied to `{}` | The unit tests mock `stopDaemon` at the module boundary (`vi.mock("./stop-daemon.js")`) with a stub that only forwards its first argument (`(w) => mockStopDaemon(w)`), so whatever `ensureDaemon` passes as the second argument is never inspected. Not observable without changing the mock to also capture and assert on `opts`. |
| `ensure-daemon.ts` | `if (nl !== -1) → if (true)` and `if (nl !== +1)` | Equivalent mutants for all test responses (response length >> 1, so `nl > 1` always). |
| `ensure-daemon.ts` | `resolve(JSON.parse(buf))` instead of `resolve(JSON.parse(buf.slice(0, nl)))` | `JSON.parse` tolerates trailing whitespace; functionally identical for single-response test cases. |
| `ensure-daemon.ts` | `.trim()` variants of the `stderrBuf.slice(consumed, newline).trim()` line | Only observable with multi-line or whitespace-padded stderr output from the spawned process. Single-line ready signal in tests makes both variants equivalent. |
| `ensure-daemon.ts` | `NoCoverage` — timer callback and JSON-parse catch in `spawnDaemon` | Timer fires after 30s (no fake-timer tests for the timeout path); JSON-parse catch only fires on truly malformed stderr (never in production). |

**`daemon.ts` (scoped run, 13.29% — see the bulk-noise note below before reading this as a quality signal):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `daemon.ts` | `readLockfile`'s `typeof parsed === "object" && parsed !== null` clauses forced to `true` | Verified by hand: every JSON shape that could slip through (primitive, array, `null`) ends up either producing a `.pid` that's `undefined` — which `process.kill(undefined, 0)` throws on — or, for `null` specifically, throwing on the `.pid` property access itself. Both are caught by an enclosing `catch` (readLockfile's own for the latter, the caller's for the former) and the function still returns `false`. Not equivalent by luck of a specific test — no input reaches a different observable outcome. |
| `daemon.ts` | `readLockfile`'s `typeof (parsed as Record<string, unknown>).startedAt === "number"` forced to `true` | `startedAt` is written to the lockfile but never read back by any current caller (`isDaemonAlive`, `stopDaemon`, `runStop` only ever use `pid`). Its shape check is unobservable dead validation weight until something consumes the field. |
| `daemon.ts` | `readLockfile`'s outer `catch { return null; }` emptied (falls through to implicit `undefined`) | `isDaemonAlive`'s `if (lock === null) return false;` doesn't match `undefined` (strict equality), so it falls through to `process.kill(lock.pid, 0)` — `undefined.pid` throws, caught by `isDaemonAlive`'s own `catch`, still returns `false`. Same absorption mechanism as the row above. |
| `daemon.ts` | `isDaemonAlive`'s `if (lock === null) return false;` forced to `if (false) return false;` | Same mechanism again: skipping the early return sends a `null` `lock` into `process.kill(lock.pid, 0)`, `.pid` on `null` throws, caught by the same function's `catch`, same `false` result. |
| `daemon.ts` | `RequestEnvelopeSchema` Zod declaration — `ObjectLiteral`/`MethodExpression` mutations on the schema fields | Same class as `operation-specs.ts`'s known noise (see `install-skills.ts`/dispatcher notes below and the general note on declarative Zod schemas) — no logic to mutate, only field declarations. |
| `daemon.ts` | `NoCoverage` — the bulk of `runDaemon`/`handleSocketRequest`'s bodies (~139 mutants) | Process-entry-point code that only runs inside a spawned daemon subprocess; see "Process-entry-point code has an inherent in-process coverage gap" below. This is why the file's scoped score reads far below threshold despite the logic it can reach being fully covered — the low headline number is expected, not a quality signal, and should not be chased as one. |

**`scenario-runner.ts` (scoped run, 95.12% — `src/**/__testHelpers__/**` is outside the default `mutate` array, so only an explicit `--mutate` run reaches the harness):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `scenario-runner.ts` | `parseScenarios` and `loadScenarios` bodies emptied (lines 19, 23) | Same class as `cases.ts`'s module-scope crash (see the eval-lane note above): both mutants break `moveFile.scenarios.test.ts` at collection — its module-level `loadScenarios(...)` call feeds `for (const scenario of file.scenarios)`, so the file fails with `Test Files 1 failed`, `Tests no tests`. Stryker's result comparison sees zero test results and reports Survived; hand-applying each mutant confirms the suite does fail. The same break fails `pnpm test` loudly in CI — this is a runner artifact, not a coverage gap. |

**`install-skills.ts` (scoped run, 94.6%):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `install-skills.ts` | `mkdir(dir, { recursive: true })` → `{}` / `{ recursive: false }` | `InMemoryFileSystem.mkdir` ignores its options and `writeFile` doesn't require a parent, so the option has no observable effect in-process — unkillable at the unit layer without rewriting the shared test double. Guarded instead by the integration smoke, which installs into a nested non-existent path (`<temp>/.claude/skills`): dropping `recursive` makes the spawned CLI fail with ENOENT and the test goes red. Loud-crash failure mode, not a silent wrong answer. The smoke runs the built `dist` in a separate process, so it cannot kill the mutant in Stryker — it is a real-execution guard only. |

**`operation-specs.ts` (excluded from the full run's `mutate` array as declarative/no-logic-to-mutate; `ReplaceTextArgsSchema`'s `.refine()` chain is the one exception — scoped run confirms 100% kill rate on both refine predicates and both `.refine()` message objects except the one noted below):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `operation-specs.ts` | Mode-XOR `.refine()`'s `{ message: "..." }` → `{}` (line 220, pre-existing) | No test asserts the mode-XOR failure's exact message text, only `success: false`. Same class as every other declarative-field survivor in this file (`.min(1)` → `.max(1)`, `.regex()` character-class narrowing) — the rest of the file is intentionally excluded from mutation scope for this reason. The glob-with-edits `.refine()` added alongside it *is* message-tested (`.error.issues[0].message` asserted per field), which is why its own `{ message: ... }` mutant is killed. |

**`dispatcher.ts` (not in the full run's `mutate` array — `src/adapters/daemon/server/**` is not in `stryker.config.mjs`'s `mutate` list; scoped run score 82.35%):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `dispatcher.ts` | `static:true` ObjectLiteral mutations replacing a full OPERATIONS table entry (`moveDirectory`, `extractFunction`, `findImporters`, `deleteFile`) with `{}` | `descriptor.schema.safeParse` throws a TypeError when `schema` is missing. Stryker's vitest runner classifies unhandled TypeErrors as errors rather than test failures, leaving these as Survived rather than Killed regardless of test count. The dispatch logic that is actually observable (checkTypeErrors block, workspace boundary enforcement, per-operation invoke bodies) is covered by the killed mutations. |
| `dispatcher.ts` | ObjectLiteral drops an invoke-body call argument to `{}` (`moveSymbol`'s `{ force }`, `searchText`'s `{ glob, excludeGlob, context, maxResults }`) | Pre-existing, untouched by this fix — the dispatcher-level `"dispatches moveSymbol/searchText and returns result shape"` smoke tests don't exercise `force`-conflict or glob-filtering behaviour, so dropping the whole options object doesn't change their observed output. Real per-operation option coverage gap at the dispatcher-integration layer (the options themselves are covered at the `operations/*.test.ts` unit layer), not something this routing fix touches. |
| `dispatcher.ts` | `typeof result.typeErrorCount === "number"` forced to `true` (L421, `warn`-vs-`success` status derivation) | `result.typeErrorCount` is only ever `number \| undefined` in practice — set from `diagnostics.typeErrorCount` (always a number) or left untouched (always `undefined`). Measured 2026-11-29: applying this mutant by hand fails three tests in `dispatcher-post-write-diagnostics.test.ts`, so it is not equivalent — Stryker's vitest runner reports it as Survived regardless, the same classification behaviour the static `ObjectLiteral` rows above describe. |

**`ts-engine/project/compiler-process.ts` (scoped run 2027-01-01):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `compiler-process.ts` | `markStale`'s `this.generation += 1` → `-= 1` | Equivalent: a program is current only when its generation equals the counter, so any change of the counter makes it stale. |
| `compiler-process.ts` | `entry?.program?.dispose()` and `api?.close()` made non-optional | Equivalent: each sits in a `try` whose empty `catch` absorbs the throw. |
| `compiler-process.ts` | `internals.client?.channel?.child` and `child?.on(...)` made non-optional | TypeScript 7.1.2 always sets these private fields. If a later release renames them, the check still runs but can no longer tell that the compiler process has died. |
| `compiler-process.ts`, `project-host.ts` | The `cwd` handed to `new API(...)` dropped, or its `workspaceRoot \|\| undefined` forced either way | No difference found. Every path the check passes is absolute, and a `types` package that only the config's folder holds is found whatever `cwd` is, whether TypeScript 7.1 or the config walk parsed the config. |

**`adapters/daemon/freshness/engine-provider.ts` (scoped run 2027-01-01):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `engine-provider.ts` | `if (!this.createEngine) throw ...` → `if (false)`; no test reaches the `throw` itself | `runDaemon` and the test setup both set a factory before anything asks for an engine. Without the guard the next line throws a `TypeError` instead. |

**`ts-engine/project/project-host.ts` (scoped run 2027-01-01):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `project-host.ts` | `addWorkspaceFiles`' `if (!this.workspaceRoot) return` and `new Project({ useInMemoryFileSystem: false })` → `{}` | `walkFiles` over an absent root yields nothing, and the options object matches ts-morph's defaults, so the project holds the same files either way. |
| `project-host.ts` | The null-and-empty guards on the LS returns — `getRenameLocations`, `getReferencesAtPosition`, `getFileReferences`, including each `length === 0` clause | The TS LS never returns null or an empty array for an in-range position. |
| `project-host.ts` | The rename options: `getRenameInfo`'s `{ allowRenameOfImportPath: false }` → `{}`, and `findRenameLocations`' `false, false, { allowRenameOfImportPath: false }` → `true`/`{}` | No test renames an import specifier, or asserts that a rename leaves strings and comments alone. |
| `project-host.ts` | `candidatesFor`'s `if (!candidates)` → `if (true)`, and its `candidateCache.set(...)` removed | The cache saves repeating the config walk. Without it the answer differs only when a config is added or removed on disk before the cache is next cleared, and no test does that. |

**`ts-engine/project/ts-config-candidates.ts` (scoped run 2026-12-26 — this file is new, and `src/ts-engine/**` is not in `stryker.config.mjs`'s `mutate` list, so only an explicit `--mutate` run reaches it):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `ts-config-candidates.ts` | `holdsOnlyReferences`' `(parsed.projectReferences?.length ?? 0) > 0` → `true` (L116), and the same comparison → `>= 0` | **Not equivalent.** The run lists both as Survived; hand-applying either fails `uses a config reached by reference even when it is not named tsconfig.json` — a reference-reached config with no `files`/`include` and no references is then treated as a solution file, so it is flushed after `tsconfig.json` instead of before it. Killed by that test. A bare `tsconfig.json` beside a non-strict `tsconfig.test.json` no longer discriminates: the folder's own config is flushed before its unreferenced siblings whether or not it is deferred. |
| `ts-config-candidates.ts` | `configsInFolder`'s `names.filter(...)` dropped (L69) | **Not equivalent.** Hand-applied: `visits a folder's own configs before the configs it references`, `stops after the config cap` and `ignores a .json file whose name does not start with tsconfig` fail — every name in the folder becomes a candidate path, so the 20-config budget is spent on names that do not parse. The run lists it as Survived. |
| `ts-config-candidates.ts` | `configsInFolder`'s `.filter((name) => name !== "tsconfig.json")` → `siblings` (L72), its predicate → `true`, and the `unshift` made unconditional (L73) | Equivalent on every fixture in the suite: `recordCandidate`'s membership check drops the duplicate `tsconfig.json`, and a folder without one only gains a path whose parse fails. Hand-applied: 492 tests green. |
| `ts-config-candidates.ts` | `configsInFolder`'s `.sort()` dropped (L71) | **Not covered.** Hand-applied: 492 tests green, but only because no fixture has two `tsconfig*.json` siblings that name the same file. There `.sort()` decides which sibling wins; dropping it leaves that to `readdirSync`. A fixture naming one file from two siblings would pin it. |
| `ts-config-candidates.ts` | `addCandidate`'s reference-pass argument `false` → `true` (the `own` flag, L48) | Equivalent: `reachedByReference` is already `true` on that call, so the flag decides nothing. Hand-applied: green. |
| `ts-config-candidates.ts` | `if (!firstPass && !reachedByReference) return;` → `if (false)` | Equivalent: a second-pass visit is either reference-reached (already let through on that same call) or dropped by `recordCandidate`'s membership check. Hand-applied: green. |
| `ts-config-candidates.ts` | `declaresFilesOrInclude`'s `json?.files` / `json?.include` → `json.files` / `json.include` (L152) | Equivalent for every input the parser produces: `ts.getParsedCommandLineOfConfigFile` returns `raw: {}` for a config holding `null`, an empty file, or malformed JSON (probed 2026-12-26), so `raw` is never `undefined` on this path. The chaining stays because `ParsedCommandLine.raw` is typed `any` and can be absent. |
| `ts-config-candidates.ts` | `readConfigFile`'s `catch { return undefined; }` emptied to `{}` (L145) | Equivalent: falling off the end of an empty `catch` also returns `undefined`. Hand-applied: green. |
| `ts-config-candidates.ts` | `configsInFolder`'s `catch` emptied — **no coverage** (L66) | The branch needs a directory `readdirSync` rejects; no fixture builds one. |
| `ts-config-candidates.ts` | The four timeouts: the `for (;;)` body → `{}` (L43), `if (parent === dir) break;` → `if (false)` (L56), `if (firstPass)` → `if (true)` (L98), `walk.visited.add(resolved);` → `;` (L87) | Each stops the walk terminating or re-enqueues a reference forever. Counted as detected; hand-applied, the candidate test file exceeds a 40 s wall clock. |

**Stryker's Survived verdicts on this file are stale often enough that hand-applying is the only classification.** Scoped runs of this file have reported three mutants as Survived that hand-application kills: `configsInFolder`'s `names.filter(...)` → `names`, and `holdsOnlyReferences`' `> 0` → `true` and → `>= 0` — the same untrustworthiness of scoped runs that the configuration section warns about. Every Survived verdict above is therefore recorded with its hand-applied result, and the three stale ones are marked **Not equivalent**. **Enforce a cap in one place.** The 20-config limit was split across two loop conditions and the guard in `addCandidate`, and that left every one of the three mutants masked by the other two: hand-applying each alone kept the suite green, so no test could pin the cap. With the loops uncapped and the guard as the single enforcement point, the cap's own mutant is killed by `stops after the config cap`. **Scores on this file, all scoped runs:** 87.59 and 91.34 (2026-12-26, before and after the survivor cleanup), 91.04 (2026-12-26, after the walk rework — 134 mutants, 118 killed, 4 timeout, 11 survived, 1 no-coverage), against a break threshold of 75.

**`ts-engine/move-symbol` and `ts-engine/imports` (forced scoped run 2027-01-01 — `move-symbol.ts` 89.56%, `forward-star-barrel-exports.ts` 100%, `repoint-re-exports.ts` 100%, `repoint.ts` 81.82%, `star-exports-of.ts` 90%, `match-new-line.ts` 100%; 271 of 296 valid mutants killed):**

`src/ts-engine/**` is not in the default `mutate` array, so only an explicit `--mutate` run reaches these files, and the run is forced: a scoped run reprints cached verdicts for the files it does not re-test, and this file's own record shows such a verdict being wrong. Every survivor below carries a verdict, and each row says how it was reached — a mutant hand-applied and a test seen to fail, a probe of the library, or reading the code the survivor sits in.

Sixteen entries were killed by tests added with the star-barrel change or with its review, each verified by
hand — the mutant applied, the one test that targets it seen to fail, the line restored: `move-symbol.ts`'s
two `getSourceFile(path) ?? addSourceFileAtPath(path)` falls, its two `?.getFilePath()` chains,
`reachesTheMovedDeclaration`'s `declarations !== undefined` check and the `moduleFile === undefined` guard
above it, `ensureSourceIsAModule`'s `matchNewLine` call, `isModule`'s condition (four
`ConditionalExpression` substitutions — the whole condition, its `imports`/`exports` pair, and each of the
two clauses alone — and two `LogicalOperator` rewrites), `starExportsOf`'s namespace filter, and both
`[cm]` regexes in `repoint.ts`. Ten of the sixteen show as a fall between the two runs of this section (the
two `??` falls, `declarations !== undefined`, all six of `isModule`'s, and `importsFrom`'s
`?.getFilePath()`); the other six were already killed by the run that measured the baseline.

The eleven survivors the four rows below mark **Not closed** are the ones left to the policy entry
`The ts-engine and daemon files carry untriaged mutation survivors` in `docs/handoff.md`.

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `move-symbol.ts` | `findExport`'s rethrow — the condition at 140 forced `false` (both spans), its `or` → `and`, and the emptied `{ throw err; }` (no coverage) | `SymbolRef.fromExport`'s only `throw` is the `SYMBOL_NOT_FOUND` EngineError (`symbol-ref.ts:36`), so nothing reaches the rethrow. Kept deliberately: an emptied catch would turn a future error inside `fromExport` into "the destination does not export the name" — the silent wrong answer this file warns about below. |
| `move-symbol.ts` | 38 `declarationText.trimStart()` → `trimEnd()` | Equivalent: a statement's `getText()` carries no leading whitespace (probed 2027-01-01: an indented top-level statement reads back as `export const x = 1;`), so the trim cannot change what `startsWith("export")` sees. |
| `move-symbol.ts` | 58 `statements.every(...)` → `.some(...)` | Equivalent where it is read: the flag picks the barrel's line only when the barrel gains one, which needs the name gone from the source; `moveToFile` takes `sourceRef.statements[0]` alone, so any second declaration of the name stays exported in the source and the barrel keeps exporting it. Probed: `export class Foo {}` beside `export interface Foo {}` gives two exported declarations, so `.some` and `.every` do differ — just never before that second declaration has left. |
| `move-symbol.ts` | 73 `if (sf !== dstSF)` → `if (true)` | Equivalent: the destination's own named imports are removed five lines above, and `mergeNamedImports` filters out a declaration holding no named imports (`withNames`), so running it on the destination merges nothing. |
| `move-symbol.ts` | 97 `if (!scope.fs.exists(destDir))` → `if (true)` | Equivalent: `mkdir(destDir, { recursive: true })` in the same block is idempotent, the same shape recorded for `relocate.ts` above. |
| `move-symbol.ts` | 182 `getExportAssignments().length > 0` → `false` | Unreachable for an accepted input: a source holding `export =` cannot also export the moved symbol, and the operation refuses a symbol that is not a direct export. |
| `move-symbol.ts` | 167 `if (moduleFile === srcSF) return true` → `false` | Equivalent: the shortcut answers for an import taken from the source itself, where the declarations lookup below reaches the same answer — the source declares the name it exports. |
| `move-symbol.ts` | 169 `declarations.some(...)` → `declarations.every(...)` | **Not closed.** It differs when the imported module exports the name more than once with only some declarations coming from the source, which such a module can only do by re-exporting the name from two files (TS2308). A fixture of that shape would kill it; none is written, and the same name twice is already a compile error. |
| `move-symbol.ts` | 79 `finally { tsCompiler.invalidateProject(absSource); }` emptied, and 80 the call dropped | **Not closed.** No test performs two operations in one project lifetime — `test-cleanup.ts` invalidates after each test — so a project the move left stale is never observed. The `move-file` cache-eviction entry in `docs/handoff.md` records the same shape; a two-step scenario would reach it. |
| `move-symbol.ts` | 85 and 88 — `includeJavaScriptImporters`: its condition's three spans, its `allowJs === true` comparison, and the options object and flag of `compilerOptions.set({ allowJs: true })` | **Not closed.** `repoints-javascript-importers-in-a-project-without-allowjs` passes whether or not the option is set, so what the option decides is unmeasured here, while the block's own comment says the setting is what puts `.js` files in the program. Needs a fixture whose `.js` importer only the `allowJs` rebuild makes visible. |
| `repoint.ts` | 9 and 11 — the `^` dropped from `^\.[cm]?tsx?$` and `^\.[cm]?jsx?$` | Equivalent: `path.extname` returns the text from the last dot, so it holds at most one dot and at index 0, and a match can only start there. |
| `repoint.ts` | 9 and 11 — the `$` dropped from the same two regexes | Equivalent on every input `repoint` is given, which is narrower than "any specifier": both callers pass a re-export whose specifier TypeScript resolved to the source (`getModuleSpecifierSourceFile() === source`), so `path.extname` sees that source's own ending — `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`, or none. The dropped `$` only adds endings that merely begin that way (`.tst`, `.json`), and neither can be the file the moved declaration came from. Accepted as the `relative-path.ts` row above is. |
| `star-exports-of.ts` | 4 (the chain substitution that drops `.filter((sf) => sf !== source)`) and 7 (that filter's body forced `true`) | **Not closed.** The exclusion can only matter for a file whose `export * from` names itself — a self-star. It would need a fixture moving a symbol out of `a.ts` while `a.ts` holds `export * from "./a"`; none is written, and no file in weaver does that. |

**Accepted / low-risk (noise):**

| Area | Survivor | Why accepted |
|------|----------|-------------|
| `sensitive-file.ts` | Regex mutations on `SENSITIVE_BASENAME_PATTERNS[0]` — `^` anchor drop, `$` drop, `.*` → `.` | Even without `^`, `service-account*.json` still matches all real filenames. Minor permissiveness; accepted. |
| `sensitive-file.ts` | Regex mutation on `SENSITIVE_BASENAME_PATTERNS[1]` — `$` drop from `/-key\.json$/` | Slightly more permissive without `$`; still blocks all real key files. Accepted. |
| `relative-path.ts` | Regex `.cts$` → `.cts` (drop `$` anchor) | `.cts` only appears at the end of filenames in practice; functional difference is zero. |
| `operations/replaceText.ts` | `if (!scope.contains(filePath)) continue;` forced to `if (false)` (pattern-mode loop) | Only false when a symlink under the workspace resolves outside it — not reproducible without constructing a real filesystem symlink escaping the fixture root. |
| `operations/replaceText.ts` | `if (!hits) continue;` forced to `if (false)` (pattern-mode loop, after the `hits.length === 0` dead branch was removed) | Skipping it is an optimisation, not a correctness guard: a file with no regex matches always round-trips through `content.replace()` unchanged, so the `updated === content` check below catches it anyway. Equivalent mutant. |
| `idle-eviction.ts` | `handle.unref()` removed | `unref` only decides whether this timer alone keeps the event loop alive, which no in-process assertion can observe. |
| `domain/workspace-scope.ts` / `operations/moveDirectory.ts` | `isSensitive`'s and `isNonEmptyDir`'s `catch { return false; }` emptied to `catch {}` (workspace-scope.ts:44, moveDirectory.ts:13) | Each `return false` stands in for a `realpath` or `readdir` that threw. Every caller tests the result in an `if`, where the `undefined` an emptied body returns takes the same branch as `false`, so no test can tell them apart. |

**Worth fixing (next quality pass):**

| Area | Gap |
|------|-----|
| `operations/rename.ts` | Near threshold; one more round may push it over. |
| `operations/findReferences.ts` | Near threshold. |

---

## Hard-won lessons

A mutation threshold is an alarm, not a target — the CI floor of 75 is not something to "hit". When a mutant survives, classify it: (a) **real gap** — the suite can't catch this logic inversion, write the missing assertion; (b) **noise** — structurally unreachable or equivalent, document exactly why (the catalog below is that record); (c) **dead code** — the branch can't be reached, remove it (see [code-standards § Defensive code vs. dead branches](../code-standards.md)). "We hit 75%" is not a classification. Optional chaining, default values, and defensive guards that silently swallow impossible states are the most dangerous survivors — they turn future bugs into silent wrong answers instead of loud crashes. If the code is supposed to always find what it looks for, make it throw when it doesn't. The dev-skills `mutation-triage` skill carries this discipline.

**The incremental report cannot tell you a test is redundant.**
Each mutant's `killedBy` records only the *first* test that killed it (always length 1), so a test that isn't a recorded killer of anything may still independently kill mutants an earlier test reached first. Using "kills no mutant" from `stryker-*-incremental.json` to hunt redundant tests over-flags massively (one trim pass measured 321 of 417 tests as non-killers). It is a *candidate* signal at best. The only sound check that a test is redundant is to remove it and re-run `pnpm test:mutate:eval:file <source>` (or `test:mutate:file`): if the survivor set is unchanged, the test carried no unique coverage. Verify one candidate at a time before/after — never cut on the report alone.

Patterns that recur across mutation rounds — read before writing tests intended to kill surviving mutants.

**An optional call inside a `try`/`catch` can be unkillable — check what receives the throw.**
`hook?.(path)` mutated to the non-optional form throws a TypeError for a caller that omits the hook, and the `catch` around the loop swallows it: same behaviour, so no test can tell the two apart. Before writing a test for an `OptionalChaining` survivor, find out where the mutated call's throw goes; if a catch absorbs it, the survivor is noise — record the reason at the line in terms of the code's behaviour ("the catch below absorbs a caller that omits it"), not by chasing a kill that does not exist.

**Passing two paths space-separated to `--mutate` fails as a config error, not a flag error.**
`stryker run --mutate a.ts b.ts` reads `b.ts` as the config path and dies with `Invalid config file "b.ts"` plus a module-resolution stack, which reads like a broken source file rather than a misused flag. Use the comma form (`--mutate 'a.ts,b.ts'`) for more than one file.


`disableTypeChecks: false` only prevents the `// @ts-nocheck` line-shift; it does not run `tsc --noEmit` on mutated files. vitest uses esbuild for transpilation (strips types, no type checking). Confirmed by 0 CompileErrors across all modules. Two practical implications:
- **Null-guard survivors** (`if (!locs || locs.length === 0)` etc.) — the return type is `SpanLocation[] | null`. TypeScript *requires* these guards; they are not dead code. They survive because the TS LS never returns null for in-range positions at runtime, not because TypeScript covers the null case.
- **Arithmetic / sort survivors** (`offset + len → offset - len`, sort comparators) — both variants are type-valid `number` expressions; TypeScript cannot distinguish semantic direction. Only tests can kill these.
"TypeScript covers this" is never a valid acceptance argument for a surviving mutant.

**TypeScript LS never returns empty/null for in-range positions.**
`getRenameLocations`, `getReferencesAtPosition`, and `getDefinitionAtPosition` all guard against null/empty results. In practice the TS LS navigates contextually to the nearest symbol for any position within a declaration. The `if (!locs || locs.length === 0)` guards are defensive dead code; accept them as survivors.

**Mutation timeouts from infinite-loop mutations count as kills — prefer a loop bounded by construction.**
`if (parent === dir) → if (false)` turns `findTsConfig`'s walk-up loop into an infinite loop. Stryker treats these as `Timeout` (not `Survived`), so they count toward the kill score and do not need separate test coverage. Two loop shapes behave differently under mutation, and the difference decides whether a test can do anything about it:

- **Termination discovered inside the loop** (`while (true)` with the exit in a guard inside) hangs when that guard is mutated. No assertion can change that — an assertion cannot run while the call never returns.
- **Bounded by construction** (`for (let i = 1; i <= MAX; i++)`) answers wrongly when its bound is mutated, so an ordinary assertion catches it.

Where the loop body calls something a test controls, a bounded mock converts the first shape into the second: queue a reply — or a distinguishable error — past the bound, so a run that iterates too far gets a wrong answer instead of looping. `eval/harness/call-model.test.ts`'s persistent-timeout test does this for `callModel`'s retry loop; the reply queued behind the two rejections is what lets `toHaveBeenCalledTimes(2)` fire, and the three mutants in that file that used to spin to the hit limit now fail in 6ms. Where the body touches nothing a test controls — or only a module-level import, which has no seam — the timeout stands.

Cost is proportional to how hot the line is, not a fixed penalty. The abort fires once the mutant is hit `dry-run hits for that mutant × 100` times (`HIT_LIMIT_FACTOR`), so the same `i--` mutation measured 6.5s on a hot loop in `src/utils/text-utils.ts` (limit 237,300) and ~0.5s in the eval lane (limits in the hundreds), against ~2s for a normal src-lane mutant in the same file. The expensive timeout is the other kind: an empty `statusReason` means the wall-clock timer fired instead, so the worker burns `timeoutFactor × netTime + timeoutMS + dry-run overhead` (~150–250s at this project's test sizes). Those appear where a mutation makes a test hang rather than a loop spin.

**Offset 0 maps to the function name, not the `export` keyword.**
`getRenameInfo(file, 0)` on `export function greetUser(...)` returns `greetUser` as the rename target (TS contextually resolves). To test `RENAME_NOT_ALLOWED`, use an import path string (e.g. `"./utils"` in `import ... from "./utils"`) with `allowRenameOfImportPath: false` — this reliably triggers `canRename: false`.

**Caching guards are performance-only survivors.**
`if (!project)` and `if (!cached)` guards prevent rebuilding on every call. Mutations that always rebuild produce identical results and are accepted survivors.

**`if (!sourceFile) → if (true)` survives even with no-tsconfig path.**
`addSourceFileAtPath` is idempotent — calling it on an already-loaded file is a no-op. `if (true)` (always call it) is semantically equivalent when the file is already in the project. `if (false)` variants are killed by the no-tsconfig tests.

**`rewriteImports` normalises whitespace.**
The replacement template always outputs `from ${quote}${rel}${quote}` (single space), regardless of how many spaces appeared in the original. A test for "multiple spaces after `from`" should assert the rewrite DID happen, not that the whitespace is preserved.

**`globToRegex("*.ts")` does NOT match root-level files.**
The implementation prepends `**/` for patterns without `/`, producing regex `^.*/[^/]*\.ts$`. This requires at least one directory separator before the basename. Root-level files (e.g. `"foo.ts"`) never match. Tests must assert `"src/foo.ts"` not `"foo.ts"`.

**The binary skip (`readTextFile`, `src/operations/read-text-file.ts`) is exercised by writing a real file with a null byte.**
Use `Buffer.concat([Buffer.from("text"), Buffer.from([0x00]), Buffer.from("more")])` and write via `fs.writeFileSync`. The binary skip is only triggered when the file is read during `searchText` or pattern-mode `replaceText`, not during the glob walk.

**`filter(Boolean)` in the git path is an equivalent mutant.**
After `split("\n")`, the subsequent `.filter((line) => extSet.has(path.extname(line)))` also filters empty strings (since `path.extname("")` is `""`, which is never in the extension set). Removing `filter(Boolean)` produces identical output. Accept this survivor.

**Gitignored non-SKIP_DIRS directories kill the git-path `BlockStatement` mutant.**
If the git-path `if` body is emptied (BlockStatement mutation), the function falls back to recursive walk. The recursive walk respects `SKIP_DIRS` but NOT `.gitignore`. A gitignored directory that is not in `SKIP_DIRS` (e.g., `private/`) would then appear in the output. The test `excludes gitignored files in directories not in SKIP_DIRS` catches this.

**Meeting the mutation threshold is not enough — read every survived mutant in new code.**
The threshold catches regressions but does not certify correctness. After each mutation run, check each survived mutant in code you wrote this session:
- A mutant that survives because the API contract makes a branch structurally unreachable (e.g. `Map.get()` never returns an empty array, only `undefined` or a non-empty array) means the condition should be simplified to remove the dead branch — not accepted as-is. Example: `if (decls && decls.length > 0)` → simplify to `if (decls)`.
- A mutant that survives because a fallback path is never exercised in tests means a test is missing. Example: `getSourceFile(path) ?? addSourceFileAtPath(path)` survives the `??` → `&&` mutation if no test uses a fresh provider that hasn't seen the dest file.
Both cases require action. Accepted survivors belong in the "Known surviving mutants" table with an explicit rationale — an unexplained survivor in new code is not acceptable.

**Downstream type-checking can absorb an upstream shape-validation mutant — verify each clause by hand, don't classify a whole cluster from one example.**
A guard that looks redundant with a later runtime check often isn't uniformly redundant. `read-lockfile.ts`'s `readLockfile` validates a lockfile's `pid` is a `number` before any caller uses it; mutating that check away still returns `false` from `isDaemonAlive` for most malformed shapes, because `process.kill(badPid, 0)` throws on `undefined` and on most non-numeric input — but `process.kill` *coerces a numeric string to a number first*, so a `pid` of `"1234"` naming a real live process slips through where `pid: undefined` does not. Same clause, same-looking mutant, different verdict depending on the exact value. Confirm the claim experimentally (e.g. `process.kill(String(process.pid), 0)` in a scratch `node -e`) rather than reasoning it through once and generalizing to every row in a cluster.

**`specifiers.length > 0` needs an importer with non-matching symbols.**
Mutation `> 0 → >= 0` includes importers with 0 matching specifiers. These "false positives" then gain a wrong import from the dest file. To kill this, add a file that imports OTHER symbols from the source (but not the moved symbol) and assert it does not gain an import from the dest.

**Process-entry-point code has an inherent in-process coverage gap.**
`runDaemon`, `runStop` body (after early-returns), and `handleSocketRequest` only run inside spawned daemon processes. v8 coverage only tracks what runs in the test runner's process. The right approach: test the validation early-returns with mocked `process.exit` (throw pattern); test exported happy-path functions directly (e.g. `stopDaemon`, `runStop` on a real daemon); accept the subprocess gap for the rest. Do NOT export private functions for testing — extract to a real module if the function deserves a public API.

**Symlink branch coverage requires real filesystem artefacts.**
`WorkspaceScope.contains` resolves the path itself, or its nearest existing ancestor when the path does not exist, through `realpath`. Create real temp dirs and symlinks pointing outside the workspace. `InMemoryFileSystem.realpath` returns its input, so only a real symlink makes the resolved location differ.

**Incremental-cache staleness on `"static": true` mutants after adding a new test file.**
A mutant on module-top-level code (e.g. `const truncate = (text, max) => ...;` declared outside any function) is marked `"static": true` in the JSON report — it can't be attributed to a specific test's coverage, since it runs once at module load rather than per-test. Stryker's incremental cache (`reports/stryker-eval-incremental.json` / `reports/stryker-incremental.json`) can reuse a prior `Survived` verdict for a static mutant even after new tests that would kill it are added to the suite, if the *source* file itself didn't change — the cache invalidation is keyed off the source, not the current test count. Symptom: a scoped run reports "Ran all tests for this mutant" and still shows `Survived`, with a `testsCompleted` count lower than the current total test count. Fix: delete the incremental cache file and re-run for an honest result; do this before trusting a `Survived` verdict on a `static: true` mutant that you've just added tests for.

**Killing ENOENT-vs-other-error guards in `node:fs` wrappers needs `vi.mock`, not `vi.spyOn`.**
To exercise the non-ENOENT and non-`Error` branches of a `readFileSync` wrapper (e.g. `loadFixture`, `readSkillFile`), you must inject a synthetic throw. Plain `vi.spyOn(fs, "readFileSync")` fails under Vitest's ESM handling of Node built-ins (`Cannot redefine property` / "Module namespace is not configurable in ESM"). Wrap the module instead: `vi.mock("node:fs", async (importOriginal) => ({ ...(await importOriginal()), readFileSync: vi.fn(actual.readFileSync) }))`, then per-test `vi.mocked(fs.readFileSync).mockImplementationOnce(() => { throw injected })`. The `Once` variant needs no `afterEach` restore — the unconsumed queue falls through to the wrapped real implementation.
