# Spike: what the coverage walk costs for a file no config covers

**Status:** Findings recorded — the cost is accepted, with a `shortcut:` comment where it is paid; the resolver design is not written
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

| Fixture | Cold | Warm, same file | After a source file appears | After that file is deleted | Warm again |
|---|---|---|---|---|---|
| Three configs | 774 ms | 113 ms | **104 ms** | 243 ms | not run |
| Nineteen references | 1438 ms | 127 ms | **119 ms** | **613 ms** | 177 ms |

The first check pays for every candidate's program — 774 ms at three configs, 1438 ms at nineteen — and every later check reuses those services. In these runs, creating a source file outside weaver did **not** bring the cost back, and deleting one cost a partial rebuild (613 ms against 1438 ms cold).

The change's first verification measured the same shape at **3348 ms cold and +593 MB of heap**, with the CLI round trip going from 1.0 s to 3.5 s, and — unlike these runs — reported the cost returning after one file was created (3815 ms, then 172 ms, then 2712 ms). The two runs disagree about that return, and the difference is not explained: fixture scale accounts for the cold figure, not for the return. That run also noted its own leftover fixture daemons had once exhausted memory, which is a candidate explanation and is untested.

## Decision

Accept the cost, and state it where it is paid. The alternative — resolving each candidate's imports before building its program, so only plausible candidates are built — is faithful only if it mirrors the program's own resolution; `ts.preProcessFile` gives specifiers as written, not resolved, so that path means reimplementing `paths`, `baseUrl`, the `resolution` mode and extension mapping. A divergence there reports a covered file as uncovered, which is the failure this change exists to remove, and it has already produced two false `success` answers in review. A bounded cold cost is the safer error.

Upgrade — replace the reach pass with a resolver built on `ts.resolveModuleName` and the candidate's own parsed options — once the cold cost shows to a user, or when a run reproduces the cost returning after a file appears.

## Not measured

Heap at both scales (only the first verification's +593 MB figure exists), the same fixtures on macOS or a case-insensitive filesystem, and what a workspace of real packages costs rather than near-empty ones.
