# Internals: get-definition

User-facing reference: [docs/commands/get-definition.md](../commands/get-definition.md).

## How it works

`getDefinition` follows the same basic pattern as `findReferences`.

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates file against workspace boundary; resolves the project engine
  ▼ getDefinition() (src/operations/getDefinition.ts)
  │   ├─ TsMorphEngine path
  │   │     ls.getDefinitionAtPosition(file, offset) → definition spans
  ▼ result { status, definitions[] }
```

Definition locations may point into `node_modules` or sibling packages — this is correct for a read-only operation.

## Technical decisions

**Why return all definitions including those in `node_modules`?**
Filtering to workspace-only definitions would silently hide the actual definition of a symbol imported from a library — which is exactly what an agent might want to inspect. The read-only nature of the operation means cross-boundary results carry no security risk.
