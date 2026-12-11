---
name: scenario-tests
description: Use when adding, changing, or deleting tests for an operation's observable behaviour — what a caller receives and what happens to the workspace. Covers the scenario file format, when a focused test is the right layer instead, and what justifies deleting a test in favour of a scenario.
metadata:
  internal: true
---

# Scenario tests

Declarative cases in `src/operations/<operation>.scenarios/`, one markdown file per case, run through the daemon dispatcher by the shared runner in `src/__testHelpers__/scenarios/`. One vitest file per operation loads the directory and runs each case.

The format exists to remove one authoring mistake. A hand-written test picks its own assertion, and `toContain("utils/useCounter")` looks reasonable while passing against a specifier that gained a `.js` and now names a different module. The runner compares the whole workspace and the whole response because it has no way to do less.

## The shape

The case file is the scenario itself, not a wrapper around it, and it carries its own given rather than reaching for a named fixture.

A case is a `# <name>` heading, its description, then `## Given`, `## When` and `## Then`. `## Given` holds the fixture: a description, and one block per file with the path after the language. `## When` holds one `sh` block per call, each a `weaver <subcommand> '<params>'` command — the words the CLI itself takes. `## Then` is recorded rather than written: the response as a bare `json` block when the case states one, then one block per file the run left behind — the whole workspace, not the part that changed.

````md
# resolves a relative edit path against the workspace root

`edits[].file` is a path param nested inside an array, so it is resolved against the workspace root.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
const value = MARKER;
```

## When

```sh
weaver replace-text '{"edits": [{"file": "src/lib.ts", "line": 1, "col": 15, "oldText": "MARKER", "newText": "1"}]}'
```

## Then

```json
{
  "status": "success",
  "filesModified": ["src/lib.ts"],
  "replacementCount": 1,
  "typeErrors": "none"
}
```

```ts src/lib.ts
const value = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
````

The file's name says what the case shows; the `# ` heading is the test name. The runner reads every `*.md` in the directory, and a case's given is whatever its own `## Given` holds.

A permutation case — where the tsconfig *is* the subject — writes its whole project out, like every other case. Two cases that differ by one file write out their own trees rather than sharing a base: the tree a case runs against is read in the case, not assembled from elsewhere.

## Two contracts, both total

- **`then.response`** is compared by deep equality, so a renamed, dropped, added or retyped field fails here. Paths are workspace-relative; the runner scrubs the temp root before comparing.
- **`then.files`** is the whole workspace the run left behind, compared as a map of path to content. A file the run created, deleted or rewrote appears here or the case fails, and a deletion is a path the map no longer holds — so what the author did not think of cannot pass.

A single-step scenario **must** state a response; a multi-step scenario **must not**. A top-level response on a sequence could only approve the last call, leaving the earlier ones unasserted while looking total — so a sequence records the workspace it left and no response, and the runner requires every step to have succeeded.

## Recording `## Then`

Both halves of `## Then` are compared whole, so writing them by hand means writing what you think the tool did. `pnpm test:approve <test file>` records what it actually did:

```sh
pnpm test:approve src/operations/moveFile.scenarios.test.ts
```

The run skips the `## Then` comparison and rewrites the section for every case whose recorded outcome differs, leaving `## Given`, `## When` and the prose byte-for-byte — so the diff is the review. A case the run agreed with is not rewritten, and the clean type-check triple comes back as the `typeErrors: none` sugar. Name the test files to scope the run; approving writes only the case files those files play.

## Choosing the layer

Write a scenario for observable behaviour. Keep a focused test when the case needs an input the format refuses to build — the current examples are a symlinked workspace root, a git index holding a path a prior move deleted, a file written between project load and the call, and a direct engine call with no operation around it.

Also keep a focused test when the format *can* build the input but only at a cost that buries what the case is for: eleven near-identical fixture files to prove a ten-item cap say less than a loop that writes eleven importers. The test still goes through `dispatchRequest` — only the setup moves into code, so the layer is unchanged.

**Mutation parity is not a deletion criterion.** Those focused tests read as redundant because their mutants die to other tests. They are still the only place those inputs exist. Delete a test because a named scenario now covers the same input, not because the score held.

When retiring tests in favour of scenarios:

1. Map each test to the scenario replacing it, one by one. A test with no mapping stays.
2. Record the mutation score over the operation's call graph **before** deleting anything — it cannot be recovered afterwards.
3. Re-run it after as a backstop, and account for every mutant that was killed before and survives now.

Note that `src/ts-engine/**` and `src/operations/**` are commented out of `mutate` in `stryker.config.mjs`, and `src/**/__testHelpers__/**` is excluded outright. A green `pnpm check` measures none of this; the run has to be explicit (`--mutate <files> --force`). `reports/` is gitignored, so a partial run's incremental cache stays local.

## Gotchas

- **An empty block is an empty file; a block holding one blank line is a file holding `\n`.** Every other block reads back with a trailing newline added, so the closing fence directly under the opening one is the only way to state a zero-byte file — which a move that empties its source leaves behind.
- **The runner resolves only the params a method declares as paths.** `pathParams` in `OPERATION_SPECS` is the source of truth, shared with the CLI and the dispatcher, so a method taking a literal string — a search pattern, a symbol name — receives it unjoined. Adding or removing a path param in a method's `OPERATION_SPECS` entry changes what its scenarios resolve.
- **A scenario's `description` reaches a failure message, nothing else.** Use it to say why the expectation is what it is — most valuable on a case pinning behaviour known to be wrong, where the expected content looks like a bug and the next reader needs to know it is deliberate.
- **Resolution rewrites the values it resolves, so the runner copies each step before resolving it.** A nested declaration (`edits[].file`) is written through the array element it names, and `when` belongs to the parsed scenario file the whole suite shares — the copy is what keeps a second run of the same scenario resolving against its own root.
