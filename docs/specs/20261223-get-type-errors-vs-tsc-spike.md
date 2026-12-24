# Spike: `get-type-errors` against `tsc`

**Status:** Findings recorded — the command was removed in both modes
**Date:** 2026-12-23
**Related:** [why.md](../why.md) (the product decision), [handoff.md](../handoff.md) (open bugs in the type check after a write), [`src/daemon/post-write-diagnostics.ts`](../../src/daemon/post-write-diagnostics.ts)

## Question

weaver shipped a standalone type check in two modes — one file, or the whole project under a tsconfig — and the eval counted a model running `tsc` instead as a failure.

The question this settles is whether weaver should offer that check at all, when the agent can run `tsc --noEmit -p <tsconfig>` itself. Three things decide it: how long each takes, what the daemon-backed answer adds over the compiler's, and whether that answer can be wrong.

## Method

Measured on this repository rather than a fixture, with the daemon warm where the number depends on it:

- whole-project `tsc --noEmit -p tsconfig.json`, on TypeScript 6.0.3 and 7.1.2;
- `get-type-errors` cold, warm with nothing changed, and warm just after an edit made outside weaver;
- the stale-answer probe: change a file from the shell so an importer stops compiling, then call the check at once, or 0.3 s or 0.6 s later, and count how often it reports the new error.

## Results

| Check | Time on this repo |
|---|---|
| `tsc --noEmit -p tsconfig.json`, TypeScript 6.0.3 | 2.4–2.6 s |
| `tsc --noEmit -p tsconfig.json`, TypeScript 7.1.2 | 0.32–0.37 s |
| `get-type-errors`, warm, nothing changed | 0.13–0.18 s |
| `get-type-errors`, warm, after an outside edit | 2.1–3.2 s |
| `get-type-errors`, cold | 8.2 s |

With nothing changed, the warm check is faster than either `tsc` version. After an outside edit it takes about as long as TypeScript 6.0.3 and several times longer than 7.1.2. From a cold daemon it is slower than both.

**The warm answer can also be wrong.** Called at once after an outside edit, the check missed the new error in 2 of 7 whole-project runs and 3 of 4 single-file runs. All 16 runs made 0.3 s or 0.6 s later were right. That fits the watcher's 200 ms debounce (`DEBOUNCE_MS` in `src/daemon/watcher.ts`), but the cause was not traced. Nothing in the response says the answer may be old.

## What this means for the design

`tsc` answers from the compiler with no daemon state, so it cannot serve a stale answer. A check on its own is the compiler's job; `weaver get-type-errors` was removed, single-file mode included.

The check **after a write** stays. It returns the type errors in the files the operation changed, in the same response, so the agent needs no second command. It can also miss errors just after an outside edit; [handoff.md](../handoff.md) tracks that.

## Reflection

The command's case rested on a real trap: `tsc --noEmit src/a.ts` names a file on the command line, and TypeScript 6.0.3 and 7.1.2 refuse that beside a `tsconfig.json` (TS5112), so the check does not run at all. `tsc --noEmit -p <tsconfig>` avoids the trap: it loads the config and checks the whole project.
