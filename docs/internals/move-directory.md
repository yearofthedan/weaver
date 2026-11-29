# Internals: move-directory

User-facing reference: [docs/commands/move-directory.md](../commands/move-directory.md).

## How it works

```
tool call
  |
  v dispatcher (src/daemon/dispatcher.ts)
  |   validates oldPath and newPath against workspace boundary; resolves the project engine
  v moveDirectory() (src/operations/moveDirectory.ts)
  |   1. Validate: oldPath exists and is a directory, newPath is not inside oldPath,
  |      destination is not a non-empty directory
  |   2. Enumerate all files recursively (skips SKIP_DIRS: node_modules, .git, etc.)
  |   3. Call engine.moveDirectory(oldPath, newPath, scope) -- batch move
  |      of all source files (.ts, .tsx, .js, .jsx) via the TS language
  |      service (getEditsForFileRename per file, merged, then applied).
  |      Import rewrites are computed before any disk writes; intra-directory
  |      imports (e.g. ./utils) are filtered out and preserved as-is.
  |   4. For each non-source file (.json, .md, .css, images, etc.):
  |      plain fs.rename() via scope.fs -- no compiler involvement
  |   5. Return aggregated result
  v dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  v result { status, filesMoved, filesModified, filesSkipped, oldPath, newPath, typeErrors }
```

The operation is a thin orchestrator: it delegates all source-file work to `engine.moveDirectory()`, which uses the TS language service (`getEditsForFileRename`) per source file, merges edits, applies them to importers outside the moved directory, then does an atomic `fs.renameSync` for the physical move.

## Technical decisions

**Why enumerate all files, not just source files?**
Users expect "move this directory" to move everything -- config files, images, markdown. Only source files need compiler-aware import rewriting; the rest get a plain filesystem rename. This matches user intent without wasting compiler cycles on non-source files.

**Why batch `getEditsForFileRename` instead of sequential `moveFile` calls?**
Sequential per-file moves are fundamentally broken for intra-directory imports. When `main.ts` is moved first, the rewriter sees `utils.ts` still at the old path and rewrites the import to a cross-tree path. When `utils.ts` moves next, nobody goes back to fix `main.ts`. The batch approach computes all edits while files are still at their original locations, filters out intra-directory edits (those specifiers are still valid after the move), applies external edits, then does a single `fs.renameSync` for the physical move.

**Why `getEditsForFileRename` instead of ts-morph's `directory.move()`?**
ts-morph's `directory.move()` has two bugs: it strips `.js`/`.mjs`/`.cjs` extensions from import specifiers (breaking ESM/nodenext projects) and doesn't resolve extensionless specifiers to `.ts` files. The TS language service's `getEditsForFileRename` handles both correctly. See [docs/tech/ts-morph-apis.md](../tech/ts-morph-apis.md) for the full analysis.

**Why not reuse `walkFiles` from `file-walk.ts`?**
`walkFiles` filters by extension (only TS/JS extensions) and uses `git ls-files` or `readdirSync` for discovery. `moveDirectory` needs all files regardless of extension, so it uses its own `enumerateAllFiles` recursive walk that only skips `SKIP_DIRS`.
