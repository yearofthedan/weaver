# 1. Which TypeScript answers the type check after a write

Assessed: 2027-01-01

## Context

Every write operation ends by type-checking the files it wrote ([post-write type check](../internals/post-write-type-check.md)). That needs a TypeScript compiler, and the repo already ships one for the refactoring operations: the private copy of TypeScript's classic compiler inside ts-morph. The two are now different versions — the host `typescript` package is 7.1.2, and ts-morph 28 bundles TypeScript 6.0.2 in `@ts-morph/common` — so the check has to pick one.

TypeScript 7 removed the classic in-process API (`ts.createProgram`, `ts.createLanguageService`) from the host package, which now exports a version stub. Its replacement, `typescript/sync`, runs `tsc --api` as a child process and answers over a pipe. ts-morph is untouched by the removal because it carries its own compiler, but its module graph gains no language feature shipped after 6.0 until it is ported.

Three forces favour 7.1. It accepts config options that 6 rejects, such as `lib: ["es2026"]`. Microsoft intends 6.0 to be the last release built on the old compiler ([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/)). And the 7.1 check builds its programs from disk after every write, where the in-process check kept parsed files between checks. Those kept files gave stale answers after an edit to a `package.json` `type`, or after a write to a file the program reached through a symlink, and dropping them made an in-process check about three times as slow ([rebuild cost](../specs/20260906-diagnostic-rebuild-cost-spike.md)).

Two forces pull the other way. The check exists to report the errors `tsc` would, and a second compiler can answer differently from the one doing the refactoring. And a config that sets an option 7.1 removed (`baseUrl`, `moduleResolution: node`), which 6 still honours, cannot be checked.

Speed does not settle it. Through the CLI, a repeat check on 7.1 is faster on this repo, and level or slower on a fixture of 19 referenced packages ([figures and method](../specs/20261227-coverage-walk-cost-spike.md#through-the-cli-2026-12-31)).

## Options considered

| Option | Current after a write | Compiler line | Errors matching `tsc` | Configs 7.1 understands | Cost of reversal |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Host TypeScript 7.1 through `typescript/sync` | Yes: programs are built from disk after every write | Continues | Code, message and position match 6 on 11 of 13 files in the spike; the other two differ only in the text of TS6307 | Honoured, at the cost of refusing the configs that use a removed option | Either `typescript` goes back below 7 or a second compiler package is added, and projects lose the options only 7.1 reads |
| ts-morph's bundled TypeScript 6, through a ts-morph project | Not assessed | 6.0 is intended to be the last release | Wrong under NodeNext: false errors and missed ones ([why](../tech/ts-morph.md)) | `lib: ["es2026"]` and later names are rejected as unknown | Small: it is the compiler already loaded |
| Host TypeScript 6 in-process (what the code did until 2026-12-31) | No: it kept parsed files between checks | 6.0 is intended to be the last release | Matched: it was the compiler behind tsc | `lib: ["es2026"]` and later names are rejected as unknown | Needs the typescript package held below 7, because 7.1 does not export the API |

## Decision

The check runs on the host's TypeScript 7.1, through `typescript/sync`.

ts-morph's TypeScript 6 is ruled out by its wrong answers under NodeNext. Three forces decided it over staying on TypeScript 6 in-process: 7.1 accepts config options that 6 rejects, it answers from disk after every write, and it is not on a compiler line that is ending. The second compiler is accepted because the refactoring operations cannot move to 7.1. A file the check cannot judge — no candidate config reaches it, or its config uses a removed option — is reported as unchecked rather than guessed at, which keeps a refused config from producing errors that are an artefact of the refused program.

## Consequences

The daemon now owns a compiler process. It reads the files the candidate configs name, which can be outside the workspace. It has no memory limit and no deadline of its own.

A file whose config sets a removed option is not checked. It appears in `filesNotTypeChecked` with a `warn` status, and the response does not say whether the config, a missing config or a failed compiler is the cause.

The refactoring operations keep ts-morph and its TypeScript 6, so the repo runs two TypeScript versions until ts-morph is ported, and a change to one compiler's behaviour does not carry to the other.

## Holds while

- **Checked:** Microsoft intends TypeScript 6.0 to be the last release on the old compiler ([announcement](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/), read 2026-12-31). Wrong if a later release is built on it.
- **Checked:** the check builds its programs from disk after every write ([how](../internals/post-write-type-check.md)). Wrong once a parse or a program is kept across a write.
- **Checked:** 7.1 accepts `lib: ["es2026"]`, which TypeScript 6 rejects (source: `src/ts-engine/project/covering-config.test.ts`). Wrong if 7.1 stops accepting a config option the check needs.
- **Checked:** `typescript/sync` spawns the compiler as a child process and answers over a pipe (source: `typescript@7.1.2`'s `dist/api/sync/api.d.ts`, read 2026-12-31). Wrong once the API answers in-process or moves elsewhere.
- **Checked:** the 7.1 API exposes no `findRenameLocations`, `getEditsForFileRename`, `getEditsForRefactor` or `getDefinitionAtPosition` (same source). Wrong when it gains them, which is when the refactoring could follow without ts-morph.
- **Checked:** ts-morph 28 bundles its own TypeScript 6 in `@ts-morph/common` and is unaffected by the host package's version (source: [ts-morph internals](../tech/ts-morph.md); the host `.` export resolves to a version stub). Wrong when a ts-morph release runs on the host package or bundles 7.
- **Assumed:** the refactoring stays on ts-morph and its TypeScript 6 for long enough that splitting the compiler is worth its cost. Wrong if the port lands soon, in which case the split is a second compiler to remove rather than one to keep.
- **Decided:** a file no config could judge is reported in `filesNotTypeChecked` with a `warn` status rather than as an error (product doc: [response format](../reference/response-format.md)). Wrong if that list or what `warn` means changes.
