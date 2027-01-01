# 1. Which TypeScript answers the type check after a write

Assessed: 2027-01-01

## Context

Every write operation ends by type-checking the files it wrote ([post-write type check](../internals/post-write-type-check.md)). That needs a TypeScript compiler, and the repo already ships one for the refactoring operations: the private copy of TypeScript's classic compiler inside ts-morph. The two are now different versions — the host `typescript` package is 7.1.2, and ts-morph 28 bundles TypeScript 6.0.2 in `@ts-morph/common` — so the check has to pick one.

TypeScript 7 removed the classic in-process API (`ts.createProgram`, `ts.createLanguageService`) from the host package, which now exports a version stub. Its replacement, `typescript/sync`, runs `tsc --api` as a child process and answers over a pipe. ts-morph is untouched by the removal because it carries its own compiler, but its module graph gains no language feature shipped after 6.0 until it is ported.

Three forces favour 7.1. It honours a `lib` name that 6 did not know. Microsoft intends 6.0 to be the last release built on the old compiler ([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)). And the in-process check kept parsed files between checks to stay fast, which gave stale answers after some writes, where 7.1 rebuilds from disk each time. Two pull the other way. The check exists to report the errors `tsc` would, and a second compiler can answer differently from the one doing the refactoring. And a config that sets an option 7.1 removed (`baseUrl`, `moduleResolution: node`), which 6 still honours, cannot be checked.

Speed favours 7.1 only on some workspaces. Through the CLI, the check's share of a repeat write on this repo falls from about 73 ms to 26 ms for a file in a tsconfig, and from about 127 ms to 46 ms for a file in none. On a fixture of 19 referenced packages it is level for the first and about 16 ms slower for the second ([figures and method](../specs/20261227-coverage-walk-cost-spike.md#through-the-cli-2026-12-31)).

## Options considered

| Option | Speed | Errors matching `tsc` | Configs 7.1 understands | Cost of reversal |
| :--- | :--- | :--- | :--- | :--- |
| Host TypeScript 7.1 through `typescript/sync` | 14–63 ms of a repeat write | Code, message and position match 6 on 11 of 13 files in the spike; the other two differ only in the text of TS6307 | Honoured, at the cost of refusing the configs that use a removed option | Either `typescript` goes back below 7 or a second compiler package is added, and projects lose the options only 7.1 reads |
| ts-morph's bundled TypeScript 6, through a ts-morph project | Not measured | Wrong under NodeNext: false errors and missed ones ([why](../tech/ts-morph.md)) | `lib: ["es2026"]` and later names are rejected as unknown | Small: it is the compiler already loaded |
| Host TypeScript 6 in-process (what the code did until 2026-12-31) | 15–127 ms of a repeat write | Matched: it was the compiler behind tsc | `lib: ["es2026"]` and later names are rejected as unknown | Needs the typescript package held below 7, because 7.1 does not export the API |

## Decision

The check runs on the host's TypeScript 7.1, through `typescript/sync`.

ts-morph's TypeScript 6 is ruled out by its wrong answers under NodeNext. Three things decided it over staying on TypeScript 6 in-process: reading configs as 7.1 does, answering from the disk rather than from kept parses, and not resting on a compiler line that is ending. Speed did not decide it. The second compiler is accepted because the refactoring operations cannot move to 7.1. A file the check cannot judge — no candidate config reaches it, or its config uses a removed option — is reported as unchecked rather than guessed at, which keeps a refused config from producing errors that are an artefact of the refused program.

## Consequences

The daemon now owns a compiler process. It reads the files the candidate configs name, which can be outside the workspace. It has no memory limit and no deadline of its own.

A file whose config sets a removed option is not checked. It appears in `filesNotTypeChecked` with a `warn` status, and the response does not say whether the config, a missing config or a failed compiler is the cause.

The refactoring operations keep ts-morph and its TypeScript 6, so the repo runs two TypeScript versions until ts-morph is ported, and a change to one compiler's behaviour does not carry to the other.

## Holds while

- **Checked:** `typescript/sync` spawns the compiler as a child process and answers over a pipe (source: `typescript@7.1.2`'s `dist/api/sync/api.d.ts`, read 2026-12-31). Wrong once the API answers in-process or moves elsewhere.
- **Checked:** the 7.1 API exposes no `findRenameLocations`, `getEditsForFileRename`, `getEditsForRefactor` or `getDefinitionAtPosition` (same source). Wrong when it gains them, which is when the refactoring could follow without ts-morph.
- **Checked:** ts-morph 28 bundles its own TypeScript 6 in `@ts-morph/common` and is unaffected by the host package's version (source: [ts-morph internals](../tech/ts-morph.md); the host `.` export resolves to a version stub). Wrong when a ts-morph release runs on the host package or bundles 7.
- **Assumed:** the refactoring stays on ts-morph and its TypeScript 6 for long enough that splitting the compiler is worth its cost. Wrong if the port lands soon, in which case the split is a second compiler to remove rather than one to keep.
- **Decided:** a file no config could judge is reported in `filesNotTypeChecked` with a `warn` status rather than as an error (product doc: [response format](../reference/response-format.md)). Wrong if that list or what `warn` means changes.
