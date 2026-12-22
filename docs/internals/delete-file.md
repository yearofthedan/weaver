# Internals: delete-file

User-facing reference: [docs/commands/delete-file.md](../commands/delete-file.md).

## How it works

The file must be present on disk during the scan — ts-morph needs it to resolve module specifiers. Physical deletion happens last.

```
tool call
  │
  ▼ dispatcher (src/daemon/dispatcher.ts)
  │   validates file against workspace boundary
  ▼ deleteFile() (src/operations/deleteFile.ts)
  │   ├─ scan (src/ts-engine/imports/remove-importers.ts)
  │   │     iterate the project's source files: the tsconfig's files plus every
  │   │     TS/JS file in the workspace, which ProjectHost adds on load
  │   │     for each ImportDeclaration / ExportDeclaration:
  │   │       getModuleSpecifierSourceFile() === target → remove the declaration
  │   │     handles: named imports, type-only imports, namespace imports, default imports,
  │   │              re-exports (export *, export { }), side-effect imports
  │   │     safe re-query loop: re-fetch declarations after each removal to avoid
  │   │     stale AST node references
  │   │     an importer outside the workspace is recorded in filesSkipped, not written
  │   ├─ unlinkSync(file) — physical deletion (after all importer edits written)
  │   └─ TsMorphEngine.invalidateProject(file) — drop cached project
  │         (watcher's unlink event also fires invalidateAll independently ~200ms later)
  ▼ dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  ▼ result { status, deletedFile, filesModified, filesSkipped, importRefsRemoved, typeErrors }
```

## Technical decisions

**Why delete last?**
ts-morph needs the target file present to resolve module specifiers during the scan. If the file is deleted first, `getModuleSpecifierSourceFile()` returns `undefined` for all importers and the scan finds nothing.

**Why the safe re-query loop?**
Removing a ts-morph AST node (an `ImportDeclaration`) invalidates sibling node references captured before the removal — the AST is mutated in-place. Re-querying the source file's declarations after each removal guarantees fresh references for the next iteration.
