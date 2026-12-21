# `filesModified` names the moved file's source path, which no longer exists

**type:** bug
**date:** 2026-12-21
**tracks:** handoff.md # filesModified can name a path that no longer exists

---

## Symptom

Moving a file whose own relative imports need rewriting returns both the source
and destination path in `filesModified`. The source is gone from disk by the
time the response is written, so a consumer iterating the array to read the
files it names hits ENOENT on the first entry.

```
input:    weaver move-file '{"oldPath":"tests/utils.test.ts","newPath":"tests/unit/utils.test.ts"}' --workspace /tmp/wf-repro
          workspace: tsconfig include ["src/**/*.ts"]; src/utils.ts exports greetUser;
          tests/utils.test.ts holds `import { greetUser } from "../src/utils";`
actual:   filesModified: ["/tmp/wf-repro/tests/utils.test.ts", "/tmp/wf-repro/tests/unit/utils.test.ts"]
          /tmp/wf-repro/tests/utils.test.ts MISSING on disk
expected: filesModified: ["/tmp/wf-repro/tests/unit/utils.test.ts"]
```

## Value / Effort

- **Value:** `docs/commands/move-file.md:36` promises the array holds "the moved
  file itself plus every file whose imports were rewritten". Every consumer that
  re-reads the paths it returns is broken for any move that changes the moved
  file's own specifiers — the common case for a move across depths. The
  post-write type check is *not* affected: `getTypeErrorsForFiles`
  (`src/daemon/post-write-diagnostics.ts`) filters with `files.filter((f) =>
  scope.fs.exists(f))`, so the stale path is silently dropped there. The harm is
  confined to the response array.
- **Effort:** Root cause confirmed and localised to the ledger and the relocate
  flow. The fix has more than one viable shape (see **Fix**), which is why this
  needs design before implementation.

## Expected

Every path in `filesModified` exists when the response is returned. The moved
file appears once, at its destination; importers whose specifiers were rewritten
appear as they do today.

```
input:    the reproduction above
expected: filesModified: ["/tmp/wf-repro/tests/unit/utils.test.ts"]
```

## Root cause

Confirmed 2026-12-21. The moved file's **own-import** edit is written to disk at
the *old* path before the physical rename, recording a path the rename then
removes, and nothing retracts it.

The order in `relocate()` (`src/ts-engine/relocate/relocate.ts`):

1. `applyRenameEdits(host, external, scope)` runs before `scope.fs.rename`. Its
   filter drops edits whose `fileName` starts with `from + path.sep` — edits to
   files *inside* a moved directory, which move together. For a single-file move
   `from` **is** the file, so `oldPath.startsWith(oldPath + "/")` is false and
   the moved file's own edit survives the filter. It is written through
   `scope.writeFile(oldPath, updated)`
   (`src/ts-engine/relocate/apply-rename-edits.ts`), which records the old path
   (`src/domain/workspace-scope.ts:55`).
2. `scope.fs.rename(from, to)` moves the file, carrying that content with it.
3. `tsAfterFileRename` → `rewriteMovedFileOwnImports` returns early on
   `scope.modified.includes(oldPath)`, by design: the rewrite already happened
   pre-rename.
4. `tsMoveFile` records `newPath` (`src/ts-engine/move-file/move-file.ts`).
   `oldPath` stays in `scope.modified`, and `moveFile` returns `scope.modified`
   verbatim (`src/operations/moveFile.ts`).

Isolated by changing only the moved file's content — the same deeper move with
no relative imports records the destination alone, so the driver is the
own-import edit, not the depth or the rename:

| case | `filesModified` |
| --- | --- |
| deeper move, moved file has a relative import | `[old, new]` |
| deeper move, moved file has **no** relative imports | `[new]` |
| same-depth move, import still resolves | `[new]` |

The handoff entry's theory named "the importer rewrite". The mechanism is the
moved file's *own*-import rewrite; no importer is involved in the reproduction
above (no other file imports `tests/utils.test.ts`).

`move-directory` does not reproduce: `relocate` drops every edit under `from`
for a directory move, so files inside it are never written at their old paths
(measured — `move-directory src/a src/c` with a file needing an own-import
rewrite returns only existing paths).

## Fix

> *Complete only after the Root cause above is confirmed. When the fix has
> multiple viable approaches with different correctness or risk, it needs design
> before implementation — not a guess written here.*

Left blank: the shapes below differ in correctness, so this needs a `spec` pass.

- **Retract the source path once the move completes** — the ledger gains a way
  to say a recorded path was renamed away, and `relocate`/`tsMoveFile` uses it
  after `scope.fs.rename`. Ordering matters: `rewriteMovedFileOwnImports` keys
  its early return on `scope.modified.includes(oldPath)`, so retracting before
  `tsAfterFileRename` runs re-enters that fallback. Whether the fallback's second
  pass is harmless is unmeasured, and it is not the language service's equal — it
  skips bare and aliased specifiers, which the LS rewrites.
- **Record the write against the destination** — the pre-rename write records
  `newPath`, since that is where its content ends up. The writer would have to
  know the destination.
- **Drop the moved file's own edits from `external` for a single-file move**,
  letting the post-rename `rewriteMovedFileOwnImports` do them, as it already
  does for directory moves. This is not free: the fallback only rewrites
  specifiers starting with `.`, while the LS also handles path aliases (pinned by
  `src/operations/moveFile.scenarios/follows-the-moved-file-through-an-at-path-alias.md`).
- **Filter the response to paths that exist** — rejected: it hides a wrong entry
  instead of not producing one.

> **Prompt:** If this bug affects a tool interface, response shape, or error path,
> review [`docs/agent-users.md`](../agent-users.md) — the fix should respect
> agent-user constraints (structured errors, distinct codes, bounded output).

> **Prompt:** What are the **adjacent inputs** — variations of the failing input
> that might also be broken? See **Edges** for the ones measured.

## Security

- **Workspace boundary:** no change to how membership is judged. The fix adjusts
  which paths the ledger retains; it must not relax `contains()` or the
  `writeFile` boundary check.
- **Sensitive file exposure:** none. No new file reads, and no file content
  reaches the response.
- **Input injection:** none. Paths continue to flow through `resolve`/`contains`
  as they do today.
- **Response leakage:** `filesModified` is a response field, and the fix removes
  a stale entry from it. No new content is added to any field.

## Edges

Measured:

- Same-depth move, moved file's specifiers still resolve → destination alone
  (clean today; must stay clean).
- Deeper move, moved file has no relative imports → destination alone (clean).
- `move-directory` over a subtree containing a file needing an own-import
  rewrite → existing paths only (clean).

To verify in the fix:

- The moved file's own-import rewrite keeps the language service's fidelity for
  aliased specifiers (`follows-the-moved-file-through-an-at-path-alias.md`).
- Retracting the source path does not remove a path another operation in the same
  dispatch legitimately wrote.
- A move that rewrites both the moved file's own imports and an importer's
  returns the destination once, plus the importer.

## Done-when

- [ ] Reproduction case now produces expected output
- [ ] Regression test covers the exact failing case
- [ ] Mutation score ≥ threshold for touched files
- [ ] `pnpm check` passes (lint + build + test)
- [ ] `/review-changes` run over the whole change and its findings applied — a green `pnpm check` does not stand in for it
- [ ] Docs updated if public surface changed (`docs/commands/<name>.md` for user-facing, `docs/internals/<name>.md` for implementation)
- [ ] Tech debt discovered during investigation added to handoff.md as [needs design]
- [ ] Non-obvious gotchas added to the relevant `docs/internals/` or `docs/tech/` doc, or `CLAUDE.md` if a cross-cutting process rule (skip if nothing worth recording)
- [ ] Spec moved to docs/specs/archive/ with Outcome section appended
