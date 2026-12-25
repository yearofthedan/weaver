# Internals: find-importers

User-facing reference: [docs/commands/find-importers.md](../commands/find-importers.md).

## How it works

`findImporters` wraps the TypeScript language service's `getFileReferences(fileName)` API, which returns all import/re-export statements that reference the file.

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates file against workspace boundary; resolves the project engine
  ▼ findImporters() (src/operations/findImporters.ts)
  │   ├─ TsMorphEngine path
  │   │     ls.getFileReferences(file) → spans in TS/TSX files
  ▼ result { status, fileName, references[] }
```

## Technical decisions

**Why a separate tool instead of overloading `findReferences`?**
A new `findImporters` tool with just `{ file }` is self-describing. Overloading `findReferences` with optional `line`/`col` creates a hidden mode — the name suggests symbol-level work and "omit line and col" is easy to miss. The cost of a dedicated tool is ~2 lines of tool description.
