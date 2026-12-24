# Spike: `get-type-errors` against `tsc`

**Status:** Findings recorded — the command was removed in both modes
**Date:** 2026-12-23
**Related:** [why.md](../why.md) (the product decision), [handoff.md](../handoff.md) (the two bugs the write-path check still carries), [`src/daemon/post-write-diagnostics.ts`](../../src/daemon/post-write-diagnostics.ts)

## Question

weaver shipped a standalone type check in two modes — one file, or the whole project under a tsconfig — and the eval treated a model's "tsc reflex" as the defect it existed to fix.

The question this settles is whether weaver should offer that check at all, when the agent can run `tsc --noEmit -p <tsconfig>` itself. Three things decide it: how long each takes, what the daemon-backed answer adds over the compiler's, and whether that answer can be wrong.

## Method

Measured on this repository rather than a fixture, with the daemon warm where the number depends on it:

- whole-project `tsc --noEmit -p tsconfig.json`, on TypeScript 6.0.3 and 7.1.2;
- `get-type-errors` cold, warm with nothing changed, and warm just after an edit made outside weaver;
- the stale-answer probe: change a file from the shell so an importer stops compiling, then call the check and count how often the new error comes back.

## Results

| Check | Time on this repo |
|---|---|
| `tsc --noEmit -p tsconfig.json`, TypeScript 6.0.3 | 2.4–2.6 s |
| `tsc --noEmit -p tsconfig.json`, TypeScript 7.1.2 | 0.32–0.37 s |
| `get-type-errors`, warm, nothing changed | 0.13–0.18 s |
| `get-type-errors`, warm, after an outside edit | 2.1–3.2 s |
| `get-type-errors`, cold | 8.2 s |

Warm with nothing changed, the check is much the faster — and that is the case where it has nothing new to say. It is slower than `tsc` on 7.1.2 from a cold daemon, and on a warm one it needs a rebuild exactly when the project changed outside weaver, which is the case a check exists for.

**The warm answer can also be wrong.** Called at once after an outside edit, the check missed the new error in 2 of 7 whole-project runs and 3 of 4 single-file runs. All 16 runs made 0.3 s or 0.6 s later were right. That is the watcher's 200 ms debounce (`DEBOUNCE_MS` in `src/daemon/watcher.ts`), and nothing in the response says the answer may be old.

## What this means for the design

`tsc` answers from the compiler with no daemon state, so it cannot serve a stale answer. A check on its own is the compiler's job; `weaver get-type-errors` was removed, single-file mode included.

The check **after a write** stays. Its value is being attached to the change: the response reports the diagnostics that change introduced, in the same call, without a second command — something no `tsc` invocation can do. The stale-answer window applies to it too, and that is recorded as its own handoff entry rather than fixed here.

## Reflection

The command's case rested on a real trap: `tsc --noEmit src/a.ts` names a file on the command line, which turns `tsconfig.json` off, so no `paths`, no `lib` and no `strict`. The measurement moved the answer off that ground. The trap is in naming the file, not in `tsc`, and dropping the filename asks the same question with no daemon in front of it.
