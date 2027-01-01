# Spike: what the coverage walk costs for a file no config covers

**Status:** Findings recorded — the cost is paid after every write (see *Every write drops every program*); the import-reach pass stays, and the check moves to TypeScript 7.1 instead of gaining a resolver
**Date:** 2026-12-27
**Related:** [`src/ts-engine/project/project-host.ts`](../../src/ts-engine/project/project-host.ts) (the comment on the import-reach pass), [`src/ts-engine/project/ts-config-candidates.ts`](../../src/ts-engine/project/ts-config-candidates.ts), [post-write type check](../internals/post-write-type-check.md)

## Question

The post-write check decides which config covers a written file by asking each candidate whether its program holds the file, building one program per candidate until one does. A file no config covers makes that every candidate. Is that cost acceptable for what the response buys — `filesNotTypeChecked` and a `warn` status — and how often is it paid?

## Method

The built CLI (`node dist/adapters/cli/cli.js` when this was measured; the entry is now `dist/main.js`) against fixtures in `/tmp`, writing to a TypeScript file that no config's `include` or `files` names. Wall time with `EPOCHREALTIME` around the CLI call, so the first number includes starting the daemon. One run each, on one machine: order-of-magnitude evidence for a design decision, not a benchmark.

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

The upgrade first planned was a resolver built on `ts.resolveModuleName` and the candidate's own parsed options. **Decided 2026-12-31:** keep the pass and move the check to TypeScript 7.1, which makes the pass cheap enough that neither a resolver nor removing it is worth it (see *TypeScript 7.1*).

## Every write drops every program

Predicting which writes invalidate a program gave a warm answer that differed from a cold one in four more shapes (a trailing-slash import, a symlinked package, a rewritten `package.json` `types`, a wildcard type root), so every write now drops every program. Median wall time of five warm CLI writes, predicting build against dropping build:

| Workspace | Written file | Predicting | Dropping |
|---|---|---|---|
| 19 references, 100 files each | covered | 132 ms | 140 ms |
| 19 references, 100 files each | uncovered | 140 ms | 234 ms |
| weaver's own repo | covered | 173 ms | 189 ms |
| weaver's own repo | uncovered | 121 ms | 253 ms |

The first write after the daemon starts is unchanged: 926 and 1005 ms covered, 3394 and 3356 ms uncovered at 19 references. In weaver's own repo the covered file is `src/utils/extensions.ts` and the uncovered one is `vitest.config.ts`.

## TypeScript 7.1

Measured 2026-12-31 on a copy of weaver's own repo, calling the check in-process rather than through the CLI, with the file rewritten before each check. The covered file is `src/ts-engine/project/project-host.ts`, which costs more to check than the one in the table above; the uncovered one is `vitest.config.ts`. The 7.1.2 script used `typescript/sync`, opened all three root configs and invalidated everything after each write. It picked the first config whose program held the file, a simpler rule than the walk's.

| Check | TypeScript 6.0.3 | TypeScript 7.1.2 |
|---|---|---|
| First, uncovered file | 1814 ms | 85 ms |
| Repeat, uncovered file (3 runs) | 108–117 ms | 21–28 ms |
| Repeat, covered file (3 runs) | 372–475 ms | 70–76 ms |

Both versions gave the same errors on a plain type error and on the four shapes above. They differed on a config using `moduleResolution: node10` and `baseUrl`, which 7.1.2 no longer accepts: it reported a TS2307 that 6.0.3 does not.

### Re-run, 2026-12-31

The same call, on the shape the check now has: eight iterations per target, the file rewritten before
each check. Each check parses the config, builds a new program and disposes the previous one,
in-process through `typescript/sync`. The targets are a copy of weaver's repo and the
nineteen-reference fixture.

| Target | First | Warm (7 runs) |
|---|---|---|
| weaver's repo, covered (`src/ts-engine/project/project-host.ts`) | 143 ms | 29–43 ms |
| weaver's repo, uncovered (`vitest.config.ts`) | 114 ms | 32–53 ms |
| 19 references, covered (`packages/p7/src/m1.ts`) | 51 ms | 4–19 ms |
| 19 references, uncovered (`eslint.config.ts`) | 145 ms | 57–68 ms |

The child process's resident memory, read with `ps` on the same targets, was 67–256 MB, and 194–275 MB
after 150 rebuilds on weaver's repo.

7.1 refused or accepted each of twelve removed or changed options alike, whether TypeScript 6 or 7.1
had parsed the config (`baseUrl`, `moduleResolution: node10` and `classic`, `target: es5`,
`esModuleInterop`, `allowSyntheticDefaultImports`, `alwaysStrict`, `outFile`, `downlevelIteration`,
`module: amd`, `umd`, `system`). Errors were also compared between 6 and 7.1 on thirteen files from
ten small fixture configs. The codes matched on all thirteen. Message and position matched on eleven;
the other two differ only in TS6307's text, where 6 names the project's tsconfig path and 7.1 leaves
it empty.

### Through the CLI, 2026-12-31

The in-process figures above overstate the gain. This run timed whole `replace-text` calls through the
built CLI, with a warm daemon, on the build at `2681a87a` and on the build that replaced it with the
7.1 check. The covered files are `src/ts-engine/project/project-host.ts` in weaver's repo and
`packages/p7/src/m1.ts` in the fixture; the uncovered ones are `vitest.config.ts` and
`eslint.config.ts`. Each round made twelve writes with the check on, alternating with twelve that
passed `checkTypeErrors: false`. Each figure is the average of the two rounds' medians, and the check's
share is the difference between the two kinds of write.

| Written file | Whole call, before | Whole call, after | Check's share, before | Check's share, after |
|---|---|---|---|---|
| weaver's repo, covered | 180 ms | 124 ms | 73 ms | 26 ms |
| weaver's repo, uncovered | 231 ms | 144 ms | 127 ms | 46 ms |
| 19 references, covered | 121 ms | 123 ms | 15 ms | 14 ms |
| 19 references, uncovered | 162 ms | 171 ms | 47 ms | 63 ms |

The first write after the daemon starts, one run each, went from 1664 ms to 531 ms for weaver's covered
file. Why TypeScript 6 measured 372–475 ms in-process for a check that costs about 73 ms here was not
found.

## Not measured

Heap at both scales as a series (one uncontrolled reading of ~935 MB after the nineteen-reference run exists), the same fixtures on macOS or a case-insensitive filesystem, and what a workspace of real packages costs rather than near-empty ones.
