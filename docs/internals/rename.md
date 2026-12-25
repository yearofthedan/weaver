# Internals: rename

User-facing reference: [docs/commands/rename.md](../commands/rename.md).

## How it works

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates file against workspace boundary; resolves the project engine
  ▼ rename() (src/operations/rename.ts)
  │   ├─ TsMorphEngine path
  │   │     ls.findRenameLocations(file, offset) → spans in TS/TSX files
  │   │     boundary-check each target file → write passing files
  ▼ result { status, filesModified, filesSkipped }
```

The symbol under the cursor at (line, col) is renamed. If no renameable symbol is found at that position, the operation returns `SYMBOL_NOT_FOUND`.

## Technical decisions

**Why language-service rename locations instead of `target.rename()` (ts-morph)?**
`target.rename()` is an AST mutation API that applies all edits atomically and saves every dirty file. It has no per-file whitelist, so workspace boundary enforcement would require reverting writes after the fact. Language-service rename locations return text spans — boundary-check each file, then write only the ones that pass.
