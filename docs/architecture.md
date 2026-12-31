# Architecture

**Purpose:** Architecture reference for the compiler, operations, and dispatch. Read before touching anything in `src/operations/`, `src/ts-engine/`, or `src/adapters/daemon/server/dispatcher.ts`.

---

## Overview

Requests flow inward through five layers: **transport** (`src/adapters/`: the CLI in `cli/`, and the daemon in `daemon/`, where `server/` serves the socket, `lifecycle/` starts, finds and stops the process, and `freshness/` keeps its engine in step with the disk) → the **dispatcher** (`src/adapters/daemon/server/dispatcher.ts`) → **operations** (`src/operations/`, one orchestrator per operation, plus the `Engine` port) → the **engine** (`src/ts-engine/`, the TypeScript compiler behind `Engine`) and the **domain** (`src/domain/`, boundary and tracking logic) → **ports** (`src/ports/`, I/O abstractions). `src/utils/` holds helpers every layer shares. `src/main.ts`, the command's entry, is the one place that builds the engine and hands it to the adapters.

[`warp.yaml`](../warp.yaml) is the module map: each module, what it may import and what it exposes, with a description where the name is not enough. `pnpm exec warp model` prints it. This page covers what that file does not: why the layers are shaped this way, and how a request moves through them.

### Design principles

These are how the system-wide [design principles](design-principles.md) apply to the engine, operation, and plugin layers. The general statements — the Dependency Rule, I/O-through-ports, compute-before-mutate, batch-over-sequential — are stated there; below is what they mean concretely in this code.

1. **Operations are orchestrators, not implementors.** An operation function should read like a recipe: resolve inputs, call domain services, return results. If it needs comments explaining what a block does, that block is a missing abstraction. *(The Dependency Rule: an operation is policy — it depends on engines and domain services, never on transport.)*
2. **Compiler work belongs behind compiler adapters.** No operation should import from `ts-morph` or call `getProjectForFile()`. The compiler adapter owns all AST access. *(The Dependency Rule applied to the compiler as a volatile detail.)*
3. **I/O goes through ports.** File reads, writes, existence checks — all through the injectable `FileSystem` interface. Tests inject `InMemoryFileSystem` instead of copying fixtures to temp directories. *(See [I/O goes through ports](design-principles.md).)* `node:path` is pure string math and is allowed anywhere; `node:fs` and `node:os` are confined to the boundary, and `warp.yaml` enforces which modules may import them. Symlink resolution and workspace validation live at the boundary (`WorkspaceScope.contains()`, `adapters/daemon/lifecycle/validate-workspace.ts`), which hold the injected `FileSystem`. What legitimately still reads disk directly: the compiler adapter (`ts-engine/`), the daemon runtime, and `utils/ts-project.ts` (reads via `ts.sys` behind a process-lifetime cache — out of scope, see handoff).
4. **The workspace boundary is a first-class object.** `WorkspaceScope` encapsulates the root, the `FileSystem`, and modification tracking — not a string threaded through every function signature.
5. **Compute before mutate.** Write operations must separate computation (reading files, resolving edits, validating preconditions) from mutation (writing files, renaming, deleting). If the compute phase fails, no files are modified. This prevents partial-state corruption where some files are updated and others aren't — a state that can't be rolled back because import rewrites touch arbitrary files across the workspace. *(The weaver-specific elaboration of [compute before mutate](design-principles.md).)*
6. **Prefer batch compiler APIs over sequential single-file calls.** When an operation involves multiple interdependent files (e.g. moving a directory where files import each other), use the compiler's batch API rather than calling single-file methods in a loop. Sequential calls see intermediate state — each call assumes only its file moved and may rewrite imports incorrectly. Batch APIs compute all changes in the project graph before writing anything to disk. *(The compiler-API form of [prefer batch over sequential](design-principles.md).)*

### Data flow: moveSymbol (write operation)

```mermaid
sequenceDiagram
    participant T as CLI
    participant D as Dispatcher
    participant O as moveSymbol operation
    participant E as engine (TsMorphEngine)
    participant TMS as tsMoveSymbol
    participant LS as TypeScript language service
    participant SR as SymbolRef
    participant WS as WorkspaceScope

    T->>D: moveSymbol(sourceFile, symbolName, destFile)
    D->>D: validate params, resolve workspace
    D->>WS: new WorkspaceScope(root, NodeFileSystem)
    D->>O: moveSymbol(engine, ..., scope)
    O->>E: moveSymbol(source, symbol, dest, scope)
    E->>TMS: tsMoveSymbol(projectHost, source, symbol, dest, scope)
    TMS->>SR: SymbolRef.fromExport(sourceFile, symbolName)
    SR-->>TMS: resolved symbol ref
    TMS->>TMS: repoint re-exports of the symbol
    TMS->>LS: getEditsForRefactor("Move to file")
    LS-->>TMS: edits to source, destination and importers
    TMS->>TMS: apply edits, keep the declaration's own text, merge imports
    TMS->>WS: writeFile() for each changed file
    E-->>O: done
    O-->>D: { filesModified: scope.modified, filesSkipped: scope.skipped }
    D-->>T: { status: "success", filesModified, filesSkipped }
```

---

## Engine interface

`TsMorphEngine` (`src/ts-engine/engine.ts`) implements `Engine`, the compiler port defined in [`src/operations/engine.ts`](../src/operations/engine.ts): queries, cache maintenance, and one action per mutating operation. An action owns its whole workflow. `TsMorphEngine` holds one `ProjectHost` and delegates each action to a standalone function in that capability's module under `src/ts-engine/` (`tsMoveFile`, `tsMoveSymbol`, `tsRename`, …), passing it the host.

---

## Project engine

`src/adapters/daemon/freshness/engine-provider.ts` owns the daemon's project engine. It never imports `ts-engine`: `src/main.ts`, the command's entry, hands `runCli` a factory that builds a `TsMorphEngine`, and `runDaemon` installs it with `useFactory`. The provider's own type for the engine, `ProjectEngine`, is `Engine` plus the three cache-maintenance calls. `getProjectEngine(workspaceRoot)` calls the factory lazily on first use, so a dispatch that consults no compiler — a text operation — builds none, and returns it for every operation. The module also forwards cache maintenance to that engine: `invalidateFile`, `refreshWrittenFile`, `markCheckStale`, `stopCheck` and `invalidateAll`. Dropping the engine — `invalidateAll`, or a new factory — stops the check's compiler process first, so nothing is left running behind a dropped engine.

The engine manages a per-tsconfig cache internally, so in a monorepo each package resolves to its own tsconfig.

The type check after a write is answered by a second compiler, TypeScript 7.1 in a child process, while the refactoring operations stay on the TypeScript inside ts-morph — [decision record 1](adr/0001-which-typescript-answers-the-write-check.md) records why.

---

## Operation dispatch

`src/adapters/daemon/server/dispatcher.ts` uses an `OPERATIONS` descriptor table (operation dispatch only — compiler resolution lives in `src/adapters/daemon/freshness/engine-provider.ts`). Each entry owns:

- `pathParams` — the params that hold file paths, each declared once as a `[name, role]` pair. The name is a top-level key (`file`) or one per element of an array (`edits[].file`); the role is `source`, `destination` or `opaque`. Every declared path is checked against the workspace boundary, then validated by role: a `source` path must exist, a `source` or `destination` path must carry a supported source extension, and an `opaque` path (a directory, and `edits[].file`) is boundary-checked only.
- `schema` — Zod schema for input validation at the socket boundary
- `invoke(getEngine, params, workspace)` — calls the operation function with the project engine accessor

```
CLI subcommand
  → src/adapters/cli/operations.ts: OPERATION_SPECS entry → resolve relative paths → callDaemon(method, params)
  → socket-request.ts: socket → dispatchRequest(method, params, workspace)
  → dispatcher.ts: OPERATIONS[method] (OPERATION_SPECS entry + invoke)
      1. refresh the known files that changed on disk (syncWithDisk)
      2. validate params (schema.safeParse)
      3. check every declared path against the workspace boundary
      4. validate each path by its declared role (existence, supported extension)
      5. descriptor.invoke(() => getProjectEngine(workspace), params, workspace)
      6. return { status: "success" | "warn", ...result }
```

Adding a new operation requires one entry in `OPERATION_SPECS` (`src/adapters/daemon/server/operation-specs.ts`) — CLI name, schema, and each path param with its role — and one `invoke` in `OPERATIONS` (dispatcher.ts). The type checker rejects an `OPERATIONS` table that misses an operation.

---

## Operations

Each operation has a page in [`docs/internals/`](internals/) describing its behaviour. They fall into three groups:

- **Mutating** (`rename`, `moveFile`, `moveDirectory`, `moveSymbol`, `deleteFile`, `setExport`, `extractFunction`): delegate to the matching `Engine` action and take a `WorkspaceScope`.
- **Read-only** (`findReferences`, `findImporters`, `getDefinition`): do not write. `findReferences` and `getDefinition` take no workspace — the boundary is enforced on the query file, not on the locations returned.
- **Filesystem-only** (`searchText`, `replaceText`): answer from the filesystem alone and never consult the engine. `searchText` walks from the workspace root and filters sensitive files; `replaceText` declares `edits[].file`, which the CLI resolves against `--workspace` before sending and the dispatcher boundary-checks before the operation runs.

---

## Workspace boundary enforcement

- **Inputs:** the dispatcher validates all `pathParams` through `WorkspaceScope.contains` before calling the operation
- **Outputs (collateral writes):** each operation checks files before writing; out-of-workspace files are skipped and returned in `filesSkipped`. Agents should surface `filesSkipped` to the user.

Input validation is at the dispatcher layer; output filtering is at the operation layer.

### FileSystem port and WorkspaceScope

`FileSystem` (`src/ports/filesystem.ts`) is a synchronous I/O interface with two implementations: `NodeFileSystem` (wraps `node:fs`) for production and `InMemoryFileSystem` (Map-backed) for unit tests. Both pass the same conformance test suite.

`WorkspaceScope` (`src/domain/workspace-scope.ts`) combines a workspace root with a `FileSystem` instance. It provides:
- `contains(path)` — resolves the path, or its nearest existing ancestor when it does not exist, and the root through the `FileSystem` port, then applies `isWithinWorkspace`
- `writeFile(path, content)` — writes via `FileSystem`, records as modified, throws `WORKSPACE_VIOLATION` if outside workspace
- `recordModified(path)` / `recordSkipped(path)` — modification tracking
- `recordRename(from, to)` — retracts `from` and records `to`
- `modified` / `skipped` getters — return tracked paths

The dispatcher constructs a `WorkspaceScope` from the workspace string and a `NodeFileSystem` instance, then passes it to the operation. All mutating operations use `WorkspaceScope`.

---

## Compiler invalidation

The daemon calls into `src/adapters/daemon/freshness/engine-provider.ts`, which forwards to the project engine. Two callers report outside edits: the file watcher, and the check `dispatchRequest` makes against the disk before each request ([watcher.md](internals/watcher.md)).

- `invalidateFile(path)` — on file change; cheaper than a full rebuild. Refreshes the engine's state for that one path.
- `invalidateAll()` — on file add/remove; drops the engine singleton so the next dispatch builds a fresh one.

The daemon's own writes take the narrower path: `refreshWrittenFile` and `markCheckStale` bring one written path to its new text and keep the engine. The type check rebuilds its programs after every write.

---

## Utility gotchas

- **`walkFiles` and `walkRecursive` (`src/utils/file-walk.ts`) differ on gitignored files, not untracked ones.** `walkFiles` shells out to `git ls-files --cached --others --exclude-standard` in a git workspace (falling back to `walkRecursive` elsewhere), so it sees untracked files but drops gitignored ones; `walkRecursive` is a plain readdir walk skipping `SKIP_DIRS`, and keeps them. Pick by whether gitignored sources must be included: a generated-but-ignored `.ts` inside a moved directory still needs its imports rewritten, so `move-directory` walks recursively, while workspace-wide project loading uses `walkFiles` to avoid pulling in ignored trees.
- **`findTsConfigForFile(filePath)` (`src/utils/ts-project.ts`) always strips one directory level.** Passing it a directory (e.g. a workspace root standing in for "no specific file") searches one level too high and can miss the tsconfig. Use `findTsConfig(dir)` when there is only a directory.

## Implementation notes

**Operations check paths through `WorkspaceScope` (`src/domain/workspace-scope.ts`).**
The boundary is enforced at two points: the dispatcher (input path validation, through `WorkspaceScope.contains`) and each operation's output loop (write filtering). `isWithinWorkspace` compares paths as given; `WorkspaceScope.contains` resolves an existing path and the root through the `FileSystem` port before calling it, which is what [security.md](security.md) describes as the control. `WorkspaceScope.isSensitive` is the check for sensitive files; [security.md](security.md) says what it blocks and how each operation responds.

**ts-morph internals — see [`docs/tech/ts-morph.md`](tech/ts-morph.md).**
Bundled TypeScript instance, `getProjectForDirectory` vs `getProjectForFile`, and module-level cache gotchas are documented there.
