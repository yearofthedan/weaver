# Internals: move-directory

User-facing reference: [docs/commands/move-directory.md](../commands/move-directory.md).

## How it works

```
tool call
  |
  v dispatcher (src/adapters/daemon/server/dispatcher.ts)
  |   validates oldPath and newPath against workspace boundary; resolves the project engine
  v moveDirectory() (src/operations/moveDirectory.ts)
  |   1. Validate: oldPath exists and is a directory, newPath is not inside oldPath,
  |      destination is not a non-empty directory
  |   2. Call engine.moveDirectory(oldPath, newPath, scope): enumerate the
  |      source files (.ts, .tsx, .js, .jsx) under oldPath, skipping SKIP_DIRS
  |      and symlinks, add any the project lacks, and compute
  |      getEditsForFileRename per file, merged. Edits inside the moved directory
  |      are dropped (those specifiers still hold); the rest are applied.
  |   3. One scope.fs.rename(oldPath, newPath) moves everything, non-source files
  |      and nested SKIP_DIRS included
  |   4. Walk newPath and record every file as moved and modified
  |   5. Return the result
  v dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  v result { status, filesMoved, filesModified, filesSkipped, oldPath, newPath, typeErrors }
```

The operation is a thin orchestrator: it delegates all source-file work to `engine.moveDirectory()`, which uses the TS language service (`getEditsForFileRename`) per source file, merges edits, applies them to importers outside the moved directory, then does one `scope.fs.rename` for the physical move.

## Technical decisions

**Why one rename rather than a move per file?**
Users expect "move this directory" to move everything -- config files, images, markdown. Only source files need compiler-aware import rewriting, so only they are enumerated before the move; the single rename carries the rest without compiler involvement.

**Why batch `getEditsForFileRename` instead of sequential `moveFile` calls?**
Sequential per-file moves are fundamentally broken for intra-directory imports. When `main.ts` is moved first, the rewriter sees `utils.ts` still at the old path and rewrites the import to a cross-tree path. When `utils.ts` moves next, nobody goes back to fix `main.ts`. The batch approach computes all edits while files are still at their original locations, filters out intra-directory edits (those specifiers are still valid after the move), applies external edits, then does a single rename for the physical move.

**Why `getEditsForFileRename` instead of ts-morph's `directory.move()`?**
ts-morph's `directory.move()` has two bugs: it strips `.js`/`.mjs`/`.cjs` extensions from import specifiers (breaking ESM/nodenext projects) and doesn't resolve extensionless specifiers to `.ts` files. The TS language service's `getEditsForFileRename` handles both correctly. See [docs/tech/ts-morph-apis.md](../tech/ts-morph-apis.md) for the full analysis.

**Why not reuse `walkFiles` from `file-walk.ts`?**
`walkFiles` filters by extension (only TS/JS extensions) and uses `git ls-files` or `readdirSync` for discovery. `moveDirectory` walks the directory itself with `walkRecursive`, which reads it from disk and skips only `SKIP_DIRS` and symlinks, so a gitignored file in the moved directory is still enumerated.
