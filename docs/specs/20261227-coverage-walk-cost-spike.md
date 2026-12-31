# Spike: what the coverage walk costs for a file no config covers

**Status:** Findings recorded — the cost is paid after every write (see *Every write drops every program*); the resolver is not built
**Date:** 2026-12-27
**Related:** [`src/ts-engine/project/project-host.ts`](../../src/ts-engine/project/project-host.ts) (the comment on the import-reach pass), [`src/ts-engine/project/ts-config-candidates.ts`](../../src/ts-engine/project/ts-config-candidates.ts), [post-write type check](../internals/post-write-type-check.md)

## Question

The post-write check decides which config covers a written file by asking each candidate whether its program holds the file, building one program per candidate until one does. A file no config covers makes that every candidate. Is that cost acceptable for what the response buys — `filesNotTypeChecked` and a `warn` status — and how often is it paid?

## Method

The built CLI (`node dist/adapters/cli/cli.js`) against fixtures in `/tmp`, writing to a TypeScript file that no config's `include` or `files` names. Wall time with `EPOCHREALTIME` around the CLI call, so the first number includes starting the daemon. One run each, on one machine: order-of-magnitude evidence for a design decision, not a benchmark.

Two fixtures, because the cost should scale with the number of candidates:

- **Three configs** — `tsconfig.json` plus two `extends` siblings over a three-file workspace, writing to a root `loose.config.ts`.
- **Nineteen references** — a root config holding `files: []` and 19 references to near-empty composite packages, writing to a root `eslint.config.ts`.

## Results

| Fixture | Cold | Warm, same file | After a source file appears, checked at once | After that file is deleted, checked at once | Warm again |
|---|---|---|---|---|---|
| Three configs | 774 ms | 113 ms | **104 ms** | 243 ms | not run |
| Nineteen references | 1438 ms | 127 ms | **119 ms** | **613 ms** | 177 ms |

The first check pays for every candidate's program — 774 ms at three configs, 1438 ms at nineteen — and every later check reuses those services. **This run's "no cost after a file appears" was a timing artefact**: the check ran inside the watcher's 200 ms debounce (`src/adapters/daemon/freshness/watcher.ts`), before the add fired `invalidateAll` (`src/adapters/daemon/freshness/watcher-callbacks.ts`) and dropped every program. A check run a second later already shows the cost back. Measured again at nineteen references: cold 3229 ms, warm 117 ms, a file created and checked immediately 115 ms, the same check one second later **2540 ms**, a second created file after a second **2794 ms**, a deletion **2676 ms** — a deletion is a full rebuild, not a partial one. At three configs the same sequence goes about 115 ms → 514–545 ms.

The change's first verification measured the same shape at **3348 ms cold and +593 MB of heap**, with the CLI round trip going from 1.0 s to 3.5 s, and reported the cost returning after one file was created (3815 ms, then 172 ms, then 2712 ms). **That run was right about the return**, and this spike was wrong to read its own runs as contradicting it: the check that beat the return here ran inside the debounce window, and fixture scale accounts for the cold figures differing (3229 vs 3348 ms).

## Decision

The cost was accepted as a bounded one-off per engine. It is not: the watcher drops the engine 200 ms after any file is added or removed, so the reach pass runs again on the next check.

The alternative — resolving each candidate's imports before building its program, so only plausible candidates are built — is faithful only if it mirrors the program's own resolution; `ts.preProcessFile` gives specifiers as written, not resolved, so that path means reimplementing `paths`, `baseUrl`, the `resolution` mode and extension mapping. A divergence there reports a covered file as uncovered, which is the failure this change exists to remove, and it has already produced two false `success` answers in review. A bounded cold cost is the safer error.

Upgrade — replace the reach pass with a resolver built on `ts.resolveModuleName` and the candidate's own parsed options — once the cold cost shows to a user, or when a run reproduces the cost returning after a file appears. The second measurement meets both: the cost returns after a file is added or removed, and the 19-reference fixture pays a multi-second check. The trigger has fired; whether to build the resolver is the builder's acceptance, and this spike records the measurement rather than deciding it.

## Every write drops every program

Predicting which writes invalidate a program gave a warm answer that differed from a cold one in four more shapes (a trailing-slash import, a symlinked package, a rewritten `package.json` `types`, a wildcard type root), so every write now drops every program. Median wall time of five warm CLI writes, predicting build against dropping build:

| Workspace | Written file | Predicting | Dropping |
|---|---|---|---|
| 19 references, 100 files each | covered | 132 ms | 140 ms |
| 19 references, 100 files each | uncovered | 140 ms | 234 ms |
| weaver's own repo | covered | 173 ms | 189 ms |
| weaver's own repo | uncovered | 121 ms | 253 ms |

The first write after the daemon starts is unchanged: 926 and 1005 ms covered, 3394 and 3356 ms uncovered at 19 references.

## Not measured

Heap at both scales as a series (one uncontrolled reading of ~935 MB after the nineteen-reference run exists), the same fixtures on macOS or a case-insensitive filesystem, and what a workspace of real packages costs rather than near-empty ones.
