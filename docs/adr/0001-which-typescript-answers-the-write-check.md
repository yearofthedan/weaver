# 1. Which TypeScript answers the type check after a write

Assessed: 2026-12-31

## Context

Every write operation ends by type-checking the files it wrote ([post-write type check](../internals/post-write-type-check.md)). That needs a TypeScript compiler, and the repo already ships one for the refactoring operations: the private copy of TypeScript's classic compiler inside ts-morph. The two are now different versions — the host `typescript` package is 7.1.2, and ts-morph 28 bundles TypeScript 6.0.2 in `@ts-morph/common` — so the check has to pick one.

TypeScript 7 removed the classic in-process API (`ts.createProgram`, `ts.createLanguageService`) from the host package, which now exports a version stub. Its replacement, `typescript/sync`, runs `tsc --api` as a child process and answers over a pipe. ts-morph is untouched by the removal because it carries its own compiler, but its module graph gains no language feature shipped after 6.0 until it is ported.

Speed favours 7.1. Measured on this repo with the file rewritten before each check ([figures and method](../specs/20261227-coverage-walk-cost-spike.md#typescript-71)): a repeat check of a covered file went from 372–475 ms to 70–76 ms, and of an uncovered file from 108–117 ms to 21–28 ms. Two counter-forces. Parity: the check exists to report the errors `tsc` would, and a second compiler is a second set of answers. And 7.1 changes what a config can mean — it parses the config itself, so a `lib` naming a release 6 did not know is honoured, and an option 7.1 removed (`baseUrl`, `moduleResolution: node`) is refused rather than quietly ignored.

## Options considered

| Option | Speed | Errors matching `tsc` | Configs 7.1 understands | Cost of reversal |
| :--- | :--- | :--- | :--- | :--- |
| Host TypeScript 7.1 through `typescript/sync` | 21–76 ms, warm | Same codes, messages and positions as 6 on every fixture tried | Honoured, at the cost of refusing the configs that use a removed option | Small: one module holds the process |
| ts-morph's bundled TypeScript 6, through ts-morph | 108–475 ms, warm | Same | `lib: ["es2026"]` and its like are misread as unknown | Small: it is the compiler already loaded |
| Host TypeScript 6 in-process (what the code did until 2026-12-31) | 108–475 ms, warm | Same | Same as ts-morph's 6 | Not available: 7.1's package does not export the API |

## Decision

The check runs on the host's TypeScript 7.1. The engine starts one `tsc --api` process on first use, keeps one program per config in it, and asks a config's program a question — does it hold this file, what are its diagnostics — returning plain data. Every write marks the programs stale, so the next question builds a new program against the text on disk and releases the old one after the new one exists.

Speed and config fidelity decided it; the second compiler is accepted because the refactoring operations cannot follow. A file the check cannot judge — no config covers it, or its config uses a removed option — is reported as unchecked rather than guessed at, which keeps a refused config from producing errors that are an artefact of the refused program.

## Consequences

The daemon now owns a compiler process. It ends with the engine — idle eviction, `invalidateAll`, or a new factory stops it first — and it reads the files the candidate configs name, which can be outside the workspace. It has no memory limit and no deadline of its own.

A project whose config sets an option 7.1 removed is no longer checked at all. Its files appear in `filesNotTypeChecked` with a `warn` status, the answer a file no config covers already got, so the response no longer distinguishes the two causes; a file a later config really covers is listed with them, because the refused program may have lost a file it owns.

The refactoring operations gain nothing from this. They keep ts-morph and its TypeScript 6, so the repo runs two TypeScript versions until ts-morph is ported, and a change to one compiler's behaviour does not carry to the other.

## Holds while

- **Checked:** `typescript/sync` spawns the compiler as a child process and answers over a pipe, with `tsserverPath`, `cwd` and `runExternalCode` as its own options (source: `typescript@7.1.2`'s `dist/api/sync/api.d.ts`, read 2026-12-31). Wrong once the API answers in-process or moves elsewhere.
- **Checked:** the 7.1 API exposes no `findRenameLocations`, `getEditsForFileRename`, `getEditsForRefactor` or `getDefinitionAtPosition` (same source). Wrong when it gains them, which is when the refactoring could follow without ts-morph.
- **Checked:** ts-morph 28 bundles its own TypeScript 6 in `@ts-morph/common` and is unaffected by the host package's version (source: [ts-morph internals](../tech/ts-morph.md); the host `.` export resolves to a version stub). Wrong when a ts-morph release runs on the host package or bundles 7.
- **Assumed:** the refactoring stays on ts-morph and its TypeScript 6 for long enough that splitting the compiler is worth its cost. Wrong if the port lands soon, in which case the split is a second compiler to remove rather than one to keep.
- **Decided:** a file no config could judge is reported in `filesNotTypeChecked` with a `warn` status rather than as an error (product doc: [response format](../reference/response-format.md)). Wrong if that list or what `warn` means changes.
