# Internals: find-references

User-facing reference: [docs/commands/find-references.md](../commands/find-references.md).

## How it works

`findReferences` is a thin wrapper around the compiler's reference API.

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates file against workspace boundary; resolves the project engine
  ▼ findReferences() (src/operations/findReferences.ts)
  │   ├─ TsMorphEngine path
  │   │     ls.getReferencesAtPosition(file, offset) → spans in TS/TSX files
  ▼ result { status, references[] }
```

Results reflect the in-memory project graph. The daemon brings that graph up to date with the disk before each request, so an edit made outside weaver is visible at once. A file added outside weaver is visible once the watcher reports it (~200ms); [watcher.md](./watcher.md#check-at-request-start) lists the other limits.

## Technical decisions

**Why no workspace filtering on output?**
Mutating operations filter output writes to the workspace boundary because writing outside the workspace is the threat. `findReferences` only reads and returns data — there is no write risk. Filtering results would silently hide valid references in shared/sibling packages, which is worse than showing them.

**Why the same `file, line, col` interface as `rename`?**
Consistent with the LSP convention and with how agents invoke rename. An agent that locates a symbol for rename can reuse the same position for `findReferences` without translation.
