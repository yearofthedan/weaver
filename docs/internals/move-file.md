# Internals: move-file

User-facing reference: [docs/commands/move-file.md](../commands/move-file.md).

## How it works

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates oldPath and newPath against workspace boundary; resolves the project engine
  ▼ moveFile() (src/operations/moveFile.ts)
  │   ├─ ls.getEditsForFileRename(oldPath, newPath)
  │   │     language service computes per-file text spans for all import path rewrites
  │   ├─ boundary-check each rewrite target → write passing files; add others to filesSkipped
  │   ├─ renameSync(oldPath → newPath) — physical file move on disk
  │   ├─ afterFileRename() — compiler hook
  │         TsMorphEngine: incremental project graph update (remove old path, add new)
  │         rewriteMovedFileOwnImports() adjusts relative specifiers
  │           inside the moved file when directory depth changes
  │         rewriteImportersOfMovedFile() fallback walk rewrites
  │           specifiers in TS/JS files the language service missed
  │           (out-of-project files, stale cache, .js extension imports)
  │   └─ scope.recordRename(oldPath, newPath) — the moved file's own-import write is re-recorded at its destination
  ▼ dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  ▼ result { status, filesModified, filesSkipped, typeErrors }
```

## Technical decisions

**Why `ls.getEditsForFileRename()` directly instead of `sourceFile.move()` (ts-morph)?**
`sourceFile.move()` + `project.save()` is an atomic API — it writes all dirty files with no per-file whitelist. Workspace boundary enforcement would require reverting writes after the fact. `getEditsForFileRename()` returns per-file text spans. Boundary-check each file before writing; skip those that fail.

**Why the language service, not a pattern matcher.**
The specifier forms a project can use are open-ended — `paths` aliases, `baseUrl`-rooted bare specifiers, `#foo` subpath imports, package `exports` maps — and module resolution answers all of them, where a pattern matcher needs a new case for each.

One consequence worth knowing: TypeScript resolves `./x.js` to `x.ts` under every `moduleResolution` mode when the `.js` is not itself in the program, so it offers to repoint a specifier naming a real hand-written `.js` that is staying put; `isCoexistingJsFileEdit` (`ts-engine/imports/rewrite-importers-of-moved-file.ts`) suppresses that.

**Paths reach the language service unresolved.**
ts-morph stores a source file under the path the OS handed back, symlinks and all (`/var/folders/…` on macOS, not `/private/var/folders/…`). `getEditsForFileRename` passes `oldPath` and `newPath` as given; resolving them through `realpath` first produces a path the language service matches to no source file, and it returns zero edits.

**Why incremental graph updates instead of full invalidation?**
ts-morph caches project state keyed by file path. After `renameSync`, the old path no longer exists but may still be in the cache. `TsMorphEngine` updates the graph incrementally (remove old source file, add new) rather than rebuilding the entire project. Full invalidation (`invalidateProject`) destroys the in-memory project graph, losing knowledge of files moved in previous calls within the same daemon session — causing ENOENT on sequential moves. Incremental updates keep the graph accurate across calls. See [docs/tech/ts-morph-apis.md](../tech/ts-morph-apis.md) for why `sourceFile.move()` is not used for this.

## Reach beyond `tsconfig.include`

Files outside `tsconfig.include` (tests, scripts) are temporarily added to the project via `addSourceFileAtPath` before the language service runs, so their imports are rewritten correctly. After the physical move, `rewriteMovedFileOwnImports()` adjusts the moved file's own relative specifiers when the language service didn't, then `rewriteImportersOfMovedFile()` catches any TS/JS files the language service missed (out-of-project importers, stale cache, `.js` extension imports under `moduleResolution: "node"`).
