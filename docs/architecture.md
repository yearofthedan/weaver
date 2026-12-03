# Architecture

**Purpose:** Architecture reference for the compiler, operations, and dispatch. Read before touching anything in `src/operations/`, `src/ts-engine/`, or `src/daemon/dispatcher.ts`.

---

## Overview

The engine layer has four tiers: **ports** define I/O abstractions, **domain** holds boundary/tracking logic and value objects, **ts-engine** holds the TypeScript compiler wrapper and action functions, and **operations** are orchestrators that delegate to the engine.

```
src/ports/               ← I/O abstractions (hexagonal ports)
  filesystem.ts         ← FileSystem interface + DirEntry
  node-filesystem.ts    ← NodeFileSystem — wraps node:fs (production)
  in-memory-filesystem.ts ← InMemoryFileSystem — Map-backed (unit tests)
  __testHelpers__/      ← filesystem-conformance.ts shared conformance test suite

src/domain/              ← domain logic independent of I/O
  workspace-scope.ts    ← WorkspaceScope — boundary enforcement + modification tracking
  security.ts           ← validateFilePath(), validateWorkspace(), isWithinWorkspace(), isSensitiveFile() — all security policy

src/ts-engine/          ← TypeScript engine layer (stateful compiler + action functions + helpers)
  engine.ts             ← TsMorphEngine — ts-morph Project; per-tsconfig cache; always-available TS fallback
  delete-file.ts        ← tsDeleteFile() — standalone action function for file deletion
  move-file.ts          ← tsMoveFile() — standalone action function for file move (edits + physical + fallback scan)
  move-directory.ts     ← tsMoveDirectory() — standalone action function for directory move (batch edits + OS rename + non-source files)
  after-file-rename.ts  ← tsAfterFileRename() — project graph update + own-import rewrite + fallback importer scan; called per file by tsMoveFile and tsMoveDirectory
  rename.ts             ← tsRename() — standalone action function for symbol rename (resolve offset, get locations, apply edits, boundary-filter, write via scope)
  extract-function.ts   ← tsExtractFunction() — standalone action function for TS Extract Symbol refactor (offset calc, LS calls, name substitution, cache invalidation)
  remove-importers.ts   ← tsRemoveImportersOf() — remove all importers of a deleted/moved file
  move-symbol.ts        ← tsMoveSymbol() — compiler work for moveSymbol (symbol lookup, AST surgery, import rewriting)
  symbol-ref.ts         ← SymbolRef — resolved exported symbol value object (lookup, unwrap, remove)
  throwaway-project.ts  ← createThrowawaySourceFile() — in-memory ts-morph project for one-off AST parsing
  import-rewriter.ts    ← ImportRewriter — rewrites named imports/re-exports of a moved symbol across files
  rewrite-own-imports.ts ← rewriteMovedFileOwnImports — adjusts a moved file's own relative specifiers
  rewrite-importers-of-moved-file.ts ← rewriteImportersOfMovedFile — rewrites external importers after a file move
  apply-rename-edits.ts ← applyRenameEdits — applies TS LS rename edits grouped by file; called by tsMoveFile and tsMoveDirectory
  __testHelpers__/      ← mock-compiler.ts (makeMockCompiler) shared test helper

src/operations/          ← the application layer: the compiler port, and one orchestrator per operation
  engine.ts             ← Engine interface (the compiler port) + the DTOs its methods speak
  rename.ts
  moveFile.ts
  moveSymbol.ts
  deleteFile.ts
  extractFunction.ts
  findReferences.ts
  getDefinition.ts
  getTypeErrors.ts
  searchText.ts
  replaceText.ts
```

### Design principles

These are how the system-wide [design principles](design-principles.md) apply to the engine, operation, and plugin layers. The general statements — the Dependency Rule, I/O-through-ports, compute-before-mutate, batch-over-sequential — are stated there; below is what they mean concretely in this code.

1. **Operations are orchestrators, not implementors.** An operation function should read like a recipe: resolve inputs, call domain services, return results. If it needs comments explaining what a block does, that block is a missing abstraction. *(The Dependency Rule: an operation is policy — it depends on engines and domain services, never on transport.)*
2. **Compiler work belongs behind compiler adapters.** No operation should import from `ts-morph` or call `getProjectForFile()`. The compiler adapter owns all AST access. *(The Dependency Rule applied to the compiler as a volatile detail.)*
3. **I/O goes through ports.** File reads, writes, existence checks — all through the injectable `FileSystem` interface. Tests inject `InMemoryFileSystem` instead of copying fixtures to temp directories. *(See [I/O goes through ports](design-principles.md).)* The **domain layer (`src/domain/`) does no `node:fs`/`node:os` I/O at all** — it is pure path/logic, enforced by `warp.yaml`, which grants `domain` only `node:path`. The **operations core (`src/operations/**`) and the shared `utils/file-walk.ts` are held to the same bar** — reads go through the injected `FileSystem` (read-only ops call `assertFileExists`; the walkers and `moveDirectory` use `scope.fs`), enforced by `warp.yaml`, which grants `operations` and `utils.helpers` no `node:fs`. Symlink resolution and workspace validation live at the boundary (`WorkspaceScope.contains()`, `daemon/validate-workspace.ts`), which hold the injected `FileSystem`. Note the distinction that makes this tractable: `node:path` is pure string math (no disk, deterministic) and is allowed anywhere including the domain — only `node:fs`/`node:os` are confined to adapters. What legitimately still reads disk directly: the compiler adapter (`ts-engine/`), the daemon runtime, and `utils/ts-project.ts` (reads via `ts.sys` behind a process-lifetime cache — out of scope, see handoff).
4. **The workspace boundary is a first-class object.** `WorkspaceScope` encapsulates the root, the `FileSystem`, and modification tracking — not a string threaded through every function signature.
5. **Compute before mutate.** Write operations must separate computation (reading files, resolving edits, validating preconditions) from mutation (writing files, renaming, deleting). If the compute phase fails, no files are modified. This prevents partial-state corruption where some files are updated and others aren't — a state that can't be rolled back because import rewrites touch arbitrary files across the workspace. *(The weaver-specific elaboration of [compute before mutate](design-principles.md).)*
6. **Prefer batch compiler APIs over sequential single-file calls.** When an operation involves multiple interdependent files (e.g. moving a directory where files import each other), use the compiler's batch API rather than calling single-file methods in a loop. Sequential calls see intermediate state — each call assumes only its file moved and may rewrite imports incorrectly. Batch APIs compute all changes in the project graph before writing anything to disk. *(The compiler-API form of [prefer batch over sequential](design-principles.md).)*

### Hexagonal layer diagram

```mermaid
graph TD
    subgraph Transport
        CLI[CLI]
        Socket[Socket]
    end

    subgraph Dispatcher
        D[dispatcher.ts<br/>schema validation / workspace gate / compiler resolution]
    end

    subgraph Operations
        rename
        moveFile
        moveSymbol
        deleteFile
        extractFunction
        findReferences
        getDefinition
        getTypeErrors
        searchText
        replaceText
    end

    subgraph Domain["Domain Services"]
        WS[WorkspaceScope]
        IR[ImportRewriter]
        SR[SymbolRef]
    end

    subgraph Engines["Engine Layer"]
        TSE[TsMorphEngine]
        TSA["Standalone Actions<br/>(tsDeleteFile, etc)"]
    end

    subgraph Ports
        FS[FileSystem]
        NFS[NodeFileSystem]
        IFS[InMemoryFileSystem]
    end

    CLI --> D
    Socket --> D
    D --> Operations
    Operations --> Domain
    Operations --> Engines
    Engines --> Domain
    Domain --> FS
    Engines --> FS
    FS -.-> NFS
    FS -.-> IFS
```

### Data flow: moveSymbol (write operation)

```mermaid
sequenceDiagram
    participant T as CLI
    participant D as Dispatcher
    participant O as moveSymbol operation
    participant E as engine (TsMorphEngine)
    participant TMS as tsMoveSymbol
    participant IR as ImportRewriter
    participant SR as SymbolRef
    participant WS as WorkspaceScope

    T->>D: moveSymbol(sourceFile, symbolName, destFile)
    D->>D: validate params, resolve workspace
    D->>WS: new WorkspaceScope(root, NodeFileSystem)
    D->>O: moveSymbol(engine, ..., scope)
    O->>E: moveSymbol(source, symbol, dest, scope)
    E->>TMS: tsMoveSymbol(project, source, symbol, dest, scope)
    TMS->>SR: SymbolRef.from(sourceFile, symbolName)
    SR-->>TMS: resolved symbol ref
    TMS->>TMS: AST surgery (copy decl, add export)
    TMS->>IR: rewrite(importerFiles, symbol, oldSource, newSource, scope)
    IR->>WS: writeFile() for each rewritten importer
    TMS->>SR: remove() from source file
    TMS->>WS: writeFile(source), writeFile(dest)
    E->>E: fallback walk (files outside tsconfig.include)
    E->>WS: writeFile() for additional importers
    E-->>O: done
    O-->>D: { filesModified: scope.modified, filesSkipped: scope.skipped }
    D-->>T: { status: "success", filesModified, filesSkipped }
```

### Which operations use which pattern

All mutating operations receive a `WorkspaceScope`, use the `FileSystem` port for I/O, and rely on domain services for boundary tracking and import rewriting. Read-only operations (`findReferences`, `getDefinition`) do not write files and do not take a workspace argument.

---

## Engine interface

`TsMorphEngine` implements `Engine` (defined in `src/operations/engine.ts`):

```typescript
interface Engine {
  // Queries
  resolveOffset(file, line, col): number
  getReferencesAtPosition(file, offset): Promise<SpanLocation[] | null>
  getDefinitionAtPosition(file, offset): Promise<DefinitionLocation[] | null>
  getFileReferences(file): Promise<SpanLocation[] | null>
  readFile(path): string
  getTypeErrors(file: string | undefined, scope: WorkspaceScope, tsConfigPath?): Promise<GetTypeErrorsResult>

  // Cache maintenance
  refreshFile(path): void

  // Actions (own the full workflow)
  deleteFile(targetFile, scope: WorkspaceScope): Promise<{ importRefsRemoved: number }>
  moveFile(oldPath, newPath, scope: WorkspaceScope): Promise<{ oldPath: string; newPath: string }>
  moveSymbol(sourceFile, symbolName, destFile, scope: WorkspaceScope, options?: { force?: boolean }): Promise<void>
  moveDirectory(oldPath, newPath, scope: WorkspaceScope): Promise<{ filesMoved: string[] }>
  rename(file, line, col, newName, scope: WorkspaceScope): Promise<RenameResult>
}
```

All mutating operations are action methods that own the full workflow. `TsMorphEngine` delegates to standalone functions (`tsDeleteFile`, `tsMoveFile`, `tsMoveSymbol`, `tsMoveDirectory`, `tsRename`) in `src/ts-engine/`. `getRenameLocations` and `notifyFileWritten` have been removed from the interface — they were intermediate steps used by operations before the migration completed. The engine layer migration is complete: the `Engine` interface now contains only queries and full-workflow actions.

---

## Project engine

`src/daemon/engine-provider.ts` owns the daemon's project engine. `getProjectEngine(workspaceRoot)` builds the single `TsMorphEngine` lazily on first use, so a dispatch that consults no compiler — a text operation — builds none, and returns it for every operation. The module also forwards cache maintenance to that engine: `invalidateFile`, `refreshWrittenFile`, `evictDiagnosticParse`, `evictAllDiagnosticParses` and `invalidateAll`.

The engine manages a per-tsconfig cache internally, so in a monorepo each package resolves to its own tsconfig.

---

## Operation dispatch

`src/daemon/dispatcher.ts` uses an `OPERATIONS` descriptor table (operation dispatch only — compiler resolution lives in `src/daemon/engine-provider.ts`). Each entry owns:

- `pathParams` — the params that hold file paths, each declared once as a `[name, role]` pair. The name is a top-level key (`file`) or one per element of an array (`edits[].file`); the role is `source`, `destination`, `opaque` or `tsconfig`. Every declared path is checked against the workspace boundary, then validated by role: a `source` path must exist, a `tsconfig` path must exist and be a file, a `source` or `destination` path must carry a supported source extension, and an `opaque` path (a directory, and `edits[].file`) is boundary-checked only.
- `schema` — Zod schema for input validation at the socket boundary
- `invoke(getEngine, params, workspace)` — calls the operation function with the project engine accessor

```
CLI subcommand
  → src/adapters/cli/operations.ts: SUBCOMMANDS table → resolve relative paths → callDaemon(method, params)
  → daemon.ts: socket → dispatchRequest(method, params, workspace)
  → dispatcher.ts: OPERATIONS[method]
      1. validate params (schema.safeParse)
      2. check every declared path against the workspace boundary
      3. validate each path by its declared role (existence, supported extension, tsconfig file)
      4. descriptor.invoke(() => getProjectEngine(workspace), params, workspace)
      5. return { status: "success" | "warn", ...result }
```

Adding a new operation requires one entry in `OPERATIONS` (dispatcher.ts) and one entry in `SUBCOMMANDS` (`src/adapters/cli/operations.ts`); declare each path param in both, with its role in the dispatcher.

---

## Operations

### Mutating

| Operation | Notes |
|-----------|-------|
| `rename` | Delegates to `engine.rename()` (action). `tsRename()` resolves offset, gets rename locations from the TS language service, groups edits by file, applies boundary filtering, and writes via `scope`. Returns `filesModified`, `filesSkipped`, `symbolName`, `newName`, `locationCount`. |
| `moveFile` | Delegates to `engine.moveFile()` (action). `tsMoveFile()` computes edits, applies them, physically moves the file, updates the project graph, and runs the fallback importer scan. |
| `moveSymbol` | Delegates to `engine.moveSymbol()` (action). `tsMoveSymbol()` performs AST surgery, then walks files outside `tsconfig.include` for fallback import rewriting. |
| `moveDirectory` | Delegates to `engine.moveDirectory()` (action). `tsMoveDirectory()` batch-computes import edits, filters intra-directory edits, applies external edits, atomically renames the directory on disk, updates the project graph per source file, and records all moved files (source + non-source) in scope. |
| `deleteFile` | Removes import/export declarations referencing the deleted file across in-project and out-of-project files; physically deletes the file |
| `extractFunction` | Delegates to `engine.extractFunction()` (action). `tsExtractFunction()` computes offsets, calls the TS language service "Extract Symbol" refactor, substitutes the caller-provided name, writes via `scope`, and returns `parameterCount`. |

### Read-only

| Operation | Notes |
|-----------|-------|
| `findReferences` | Does not take `workspace` — returns all references, including outside the workspace |
| `getDefinition` | Same — workspace boundary is only enforced on inputs (the query file), not outputs |
| `getTypeErrors` | Returns semantic diagnostics for a single file or all files in the project; errors-only, capped at 100. |

### Filesystem-only (no compiler)

| Operation | Notes |
|-----------|-------|
| `searchText` | Pure filesystem walk; no compiler needed; enforces its own boundary checks |
| `replaceText` | Pattern mode (regex) or surgical mode (edits array); enforces its own boundary checks |

`searchText` and `replaceText` answer from the filesystem alone and never consult the engine. `searchText` walks from the workspace root and filters sensitive files; `replaceText` declares `edits[].file`, which the CLI resolves against `--workspace` before sending and the dispatcher boundary-checks before the operation runs.

---

## Workspace boundary enforcement

- **Inputs:** the dispatcher validates all `pathParams` against `isWithinWorkspace` before calling the operation
- **Outputs (collateral writes):** each operation checks files before writing; out-of-workspace files are skipped and returned in `filesSkipped`. Agents should surface `filesSkipped` to the user.

Input validation is at the dispatcher layer; output filtering is at the operation layer.

### FileSystem port and WorkspaceScope

`FileSystem` (`src/ports/filesystem.ts`) is a synchronous I/O interface with two implementations: `NodeFileSystem` (wraps `node:fs`) for production and `InMemoryFileSystem` (Map-backed) for unit tests. Both pass the same conformance test suite.

`WorkspaceScope` (`src/domain/workspace-scope.ts`) combines a workspace root with a `FileSystem` instance. It provides:
- `contains(path)` — delegates to `isWithinWorkspace` (preserves symlink-resolution security)
- `writeFile(path, content)` — writes via `FileSystem`, records as modified, throws `WORKSPACE_VIOLATION` if outside workspace
- `recordModified(path)` / `recordSkipped(path)` — modification tracking
- `modified` / `skipped` getters — return tracked paths

The dispatcher constructs a `WorkspaceScope` from the workspace string and a `NodeFileSystem` instance, then passes it to the operation. All mutating operations use `WorkspaceScope`.

`ImportRewriter` (`src/domain/import-rewriter.ts`) rewrites named imports and re-exports of a moved symbol across a set of files. It provides:
- `rewrite(files, symbolName, oldSource, newSource, scope)` — scan files, rewrite matching import/export declarations, write via `scope.writeFile()`
- `rewriteScript(filePath, content, symbolName, oldSource, newSource, scope)` — rewrite a single script string; the public entry point for a caller that supplies the content itself (`rewrite` calls it once per file)

The rewriter uses throwaway in-memory ts-morph projects for AST-based rewriting. It handles full-move (repoint specifier), partial-move (split and add new import), and merge (combine with existing destination import). It operates on script text rather than files on disk.

---

## Compiler invalidation

The daemon calls into `src/daemon/engine-provider.ts`, which forwards to the project engine:

- `invalidateFile(path)` — on file change; cheaper than a full rebuild. Refreshes the engine's state for that one path.
- `invalidateAll()` — on file add/remove; drops the engine singleton so the next dispatch builds a fresh one.

The daemon's own writes take the narrower path: `refreshWrittenFile` and `evictDiagnosticParse` bring one written path to its new text without a rebuild.

---

## Shared utilities

| File | Purpose |
|------|---------|
| `src/utils/text-utils.ts` | `applyTextEdits()`, `offsetToLineCol()`, `lineColToOffset()` — text manipulation used by operations |
| `src/utils/file-walk.ts` | `walkFiles(dir, extensions)`, `walkRecursive(dir)`, `SKIP_DIRS`. `walkFiles` shells out to `git ls-files --cached --others --exclude-standard` in a git workspace, falling back to `walkRecursive` elsewhere; `walkRecursive` is always a plain readdir walk skipping `SKIP_DIRS`. **They differ on gitignored files, not untracked ones** — `--others` includes untracked files, so both walks see a freshly created file, but `--exclude-standard` drops anything gitignored while `walkRecursive` keeps it. Pick by whether gitignored sources must be included: a generated-but-ignored `.ts` inside a moved directory still needs its imports rewritten, so `move-directory` walks recursively, while workspace-wide project loading uses `walkFiles` to avoid pulling in ignored trees. |
| `src/utils/ts-project.ts` | `findTsConfig`, `findTsConfigForFile`, `tsConfigCacheKey`, `resetDiscoveryCaches` — project discovery. `findTsConfig(dir)` walks up from a directory; `findTsConfigForFile(filePath)` walks up from `path.dirname(filePath)` — it assumes its argument is a file and always strips one directory level, so passing it a directory (e.g. a workspace root standing in for "no specific file") searches one level too high and can miss the tsconfig. Use `findTsConfig` directly when there is no file, only a directory. |
| `src/utils/extensions.ts` | `TS_EXTENSIONS`, `TYPECHECK_EXTENSIONS`, `JS_EXTENSIONS`, `JS_TS_PAIRS` — file extension constants |
| `src/utils/relative-path.ts` | `computeRelativeImportPath()`, `toRelBase()` — import specifier path calculation |
| `src/utils/assert-file.ts` | `assertFileExists()`, `assertSupportedSourceFile()`, `assertTsConfigFile()` — path existence and role validation, throwing `FILE_NOT_FOUND` or `NOT_SUPPORTED` |
| `src/domain/errors.ts` | `EngineError` class + `ErrorCode` union — structured error type |
| `src/domain/security.ts` | `validateFilePath()`, `validateWorkspace()`, `isWithinWorkspace()`, `isSensitiveFile()` — workspace boundary and sensitive file policy |

## Implementation notes

**`isWithinWorkspace` and `isSensitiveFile` are both in `src/domain/security.ts`.**
The boundary is enforced at two points: the dispatcher (input path validation, through `WorkspaceScope.contains`) and each operation's output loop (write filtering). `isWithinWorkspace` compares paths as given; `WorkspaceScope.contains` resolves an existing path and the root through the `FileSystem` port before calling it, which is what [security.md](security.md) describes as the control. `isSensitiveFile` is called by `searchText` (silently skips) and `replaceText` surgical mode (throws `SENSITIVE_FILE` before touching any file).

**ts-morph internals — see [`docs/tech/ts-morph.md`](tech/ts-morph.md).**
Bundled TypeScript instance, `getProjectForDirectory` vs `getProjectForFile`, and module-level cache gotchas are documented there.
