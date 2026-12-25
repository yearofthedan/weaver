**Purpose:** Testing strategy, performance targets, and reliability guarantees for weaver.
**Audience:** Developers implementing features, reviewers evaluating PRs.
**Status:** Current
**Related docs:** [Security](security.md) (controls), [Handoff](handoff.md) (next work)

---

# Quality Spec

## Testing

### Strategy

- **Unit tests** — primary coverage at the engine layer. Each engine operation (rename, move) is tested in isolation against known inputs and expected outputs.
- **Integration tests** — run against realistic fixture projects that mirror real-world TypeScript structures. Fixtures should include cross-file dependencies, shared utilities, and modules importing across directory boundaries.
- **Scenario tests** — declarative cases in `src/operations/<operation>.scenarios/`, one markdown file per case, run through the daemon dispatcher by a shared runner. Each case carries its own given, a sequence of calls, and the whole outcome: the exact response a consumer receives, and every file the run left behind. Both are compared whole, so the assertion cannot be narrowed to the part the author happened to think of — which is the mistake a `toContain` invites. Prefer a scenario for an operation's observable behaviour; see [`.claude/skills/scenario-tests`](../.claude/skills/scenario-tests/SKILL.md) for when a focused test is still the right layer. `## Then` is recorded from a real run with `pnpm test:approve <test file>` rather than written by hand, so the file holds what the tool did and the diff is the review.

### Fixtures

Fixtures should be minimal but realistic — a small app with enough complexity to exercise edge cases:
- Shared TypeScript utilities imported by multiple files
- Modules importing across directory boundaries
- Shared helpers used from several entry points
- Barrel files and re-exports

### Eval suite

The eval suite (`eval/`) tests a different quality dimension from unit/integration tests: **do the shipped skill files cause agents to reach for weaver and emit the correct command?** Unit tests verify correct outputs given correct inputs; evals verify that agents pick the right tool in the first place.

### Don't fix pre-existing mutation scores by adding tests at the wrong layer

If mutation survivors are in code you didn't change, note them and move on. Adding integration tests to kill unit-level mutants is test duplication — the fix belongs in unit tests for the unchanged code, as a separate task. Only add tests at the layer where the logic lives.

**How it works:**

`pnpm eval` runs LLM cases (vitest, `eval/vitest.llm.config.ts`) against a local model server (Ollama, default `qwen2.5:7b-instruct`) — no API key, no cost, nothing leaves the machine. Emitted commands are asserted on, never executed. See [`docs/eval-design.md`](eval-design.md) for the full design: the two case stages (trigger and command), the seeded two-step flows, how to add cases for new operations, and how to interpret results (relative signal, not absolute scores).

The pure parts of the harness (command matching, prompt assembly, the case-table invariants) are ordinary unit tests in the `test:eval` lane and run in `pnpm check` with no model server.

### What must be covered

- All engine operations covered by unit tests
- Cross-module scenarios (imports rewritten across directories) covered by integration tests
- Error paths (symbol not found, file not found, invalid path) explicitly tested

### Reading coverage numbers

Run `pnpm coverage` for current numbers. They are deliberately not copied here — a snapshot in a doc drifts, and this one sat three months stale against a suite that had tripled, understating `daemon` by twenty points.

Nothing enforces a floor: `vitest.config.ts` configures the v8 provider with no `thresholds`, so the run reports and never fails. Read the output as a map of where assertions are thin, not as a gate.

Two areas read low for structural reasons rather than missing tests. Their integration tests spawn the built binary, so the code executing in the child process is invisible to the parent's coverage:

- **`adapters/cli`** — the CLI is exercised end-to-end through a spawned process.
- **`adapters/daemon/server` and `adapters/daemon/lifecycle`** — `handleSocketRequest` and `runDaemon` only run inside the spawned daemon.

The terminal table truncates long paths from the left, so two files whose names end alike collapse to the same display row — `ports/node-filesystem.ts` and `adapters/daemon/freshness/recording-filesystem.ts` both print as `...filesystem.ts`, and only one row appears. A new file can therefore look untested when it is fully covered. Read `coverage/lcov.info` for the specific path before concluding a file was missed; a file absent from the table is a display artefact until lcov agrees.

Above roughly 80%, mutation score is the better signal: line coverage says a line ran, not that any assertion would notice if it were wrong. See [mutation testing](tech/mutation-testing.md).

### Mutation testing

Use [Stryker](https://stryker-mutator.io/) with vitest (`pnpm test:mutate`) to validate assertion quality. Mutation testing answers "would my tests catch it if this line were wrong?" — a fundamentally different question from coverage.

- **Target mutation score:** 80%+ on scoped modules. Below 60% indicates real assertion gaps worth fixing. `break` threshold in CI is set to 75 (floor, not target).
- **Current score:** Run `pnpm test:mutate` — scores are not tracked in docs to avoid stale data.
- **Don't add to `pnpm check`** — a full run takes ~22 minutes. Run periodically or before releases.

For Stryker config details, known surviving mutants, and hard-won lessons, see **[`docs/tech/mutation-testing.md`](tech/mutation-testing.md)**.

---

### Test design patterns

Patterns established across the test suite — use these for consistency.

**Test helpers are split by concern.**
`src/__testHelpers__/helpers.ts` — fixture I/O (`fixtureTest`, `FIXTURES`, `readFile`, `fileExists`, `PROJECT_ROOT`; see [fixtureTest with body-level seed helpers](code-standards.md#use-fixturetest-with-body-level-seed-helpers)). `src/__testHelpers__/process-helpers.ts` — CLI spawn and daemon helpers (`spawnAndWaitForReady`, `killDaemon`, `callDaemonSocket`, `runCliCommand`). Import from the appropriate module.

**`spawnAndWaitForReady` and `runCliCommand` accept a `cwd` option.**
Pass `{ cwd: dir }` to spawn the CLI process with a different working directory. Required when testing the `--workspace` default (which falls back to `process.cwd()`).

**`mockReturnValue` vs `mockImplementation` for fake child processes with async gaps.**
If the code under test calls an async operation (e.g. a socket ping) before calling `spawn`, the fake child returned by `mockReturnValue(makeFakeChild())` will have its `setTimeout(0)` fire *before* `child.stderr.on("data", ...)` is registered — the ready event is missed and `spawnDaemon` times out. Fix: use `mockImplementation(() => makeFakeChild())` so the child (and its timer) is created at the moment `spawn` is called, not at test-setup time. Rule of thumb: whenever there is an `await` between calling `mockReturnValue` and the code that sets up event listeners on the returned object, use `mockImplementation` instead.

**`vi.resetModules()` + dynamic `import()` in `beforeEach` for module-level state reset.**
`ensure-daemon.ts` (and similar modules) use a module-level `let versionVerified = false`. Tests that exercise the "already verified" path require controlling this flag between test cases. The correct approach: call `vi.resetModules()` in `beforeEach`, then `const mod = await import("...")` to get a fresh module instance. Registered `vi.mock()` factories remain active after `vi.resetModules()` (mock registry is separate from module instance cache). Do NOT export the flag for testing — that is the antipattern this pattern replaces.

**Mocking `process.exit` — use the throw pattern.**
`vi.spyOn(process, "exit").mockImplementation((() => { throw new Error("EXIT"); }) as () => never)` is the standard pattern for testing code that calls `process.exit` on failure. The throw stops execution at the point the real exit would have, keeping the test hermetic. Always restore with `vi.restoreAllMocks()` in `afterEach`. For paths that do NOT call `process.exit` (happy paths), no mock is needed — await the function directly.

**Error assertions: always use `rejects.toMatchObject`.**
`await expect(op(...)).rejects.toMatchObject({ code: "ERROR_CODE" })` is idiomatic vitest and safer than `try/catch + expect.fail`. The `try/catch` pattern silently passes if the wrong error type is thrown.

**`fixtureTest` body-level seeding for operation tests.**
Each test calls `seedNamedFixture(FIXTURES.x.name)` (or `seedInlineFixture`) at the top of its own body — no shared describe-level setup. See [fixtureTest with body-level seed helpers](code-standards.md#use-fixturetest-with-body-level-seed-helpers) and `rename.test.ts`, `findReferences.test.ts`, `getDefinition.test.ts` for examples.

**`it.each` for extension-mapping tables.**
`relative-path.test.ts` uses `it.each` with named object rows (`{ src, expected, desc }`) and `$desc` as the test name template. Preferred for parametric tests where each row has a different semantic meaning.

**Vertical slice tests assert before and after.**
Always read fixture files before the operation to confirm original state, then assert both that the old string is gone and the new string is present. This catches false positives where an assertion passes because the fixture never had the expected content.

**A comparison against an empty result cannot verify a rebuild.**
When the property is that a cache, program or project was dropped and recomputed, assert against an input that makes the recomputation observable — write a change to disk behind the layer's back and require it to be reported afterwards. Two empty answers are identical whether the layer rebuilt or did nothing, so a fixture with no diagnostics passes against a no-op eviction exactly as it does against a working one.

---

## Performance

### Startup

- Server must be ready to accept tool calls within **20 seconds** of launch (ceiling, not target)
- The server must not block the agent during initialisation — it should report a not-ready state if a tool call arrives before parsing is complete
- Readiness is signalled to the agent explicitly

### Per-operation (warm server)

- All tool calls must complete within **4 seconds** on a realistic project

---

## Reliability

### Atomicity

All mutating operations (rename, move) are atomic. Either all file changes are applied, or none are. If any write fails mid-operation, all changes are rolled back.

- Implementation approach: TBD — likely staging changes in memory before writing to disk

---

## Observability

### Logging

- Logs are emitted to **stderr** to keep stdout reserved for the JSON response
- Log operations and outcomes (what was requested, what files were affected, whether it succeeded)
- **Never log code content, file contents, or symbol values** — these may contain sensitive information
- Log errors with enough context to diagnose without exposing internals (no raw stack traces in production output)

### Metrics

- Deferred — useful but the shape is TBD
- Candidates: operation latency, startup time, files modified per operation

---

---

For the threat model, controls, and known limitations, see [`docs/security.md`](security.md).
