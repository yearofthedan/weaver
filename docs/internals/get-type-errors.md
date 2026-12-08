# Internals: get-type-errors

User-facing reference: [docs/commands/get-type-errors.md](../commands/get-type-errors.md).

## How it works

```
tool call
  │
  ▼ dispatcher (src/daemon/dispatcher.ts)
  │   getProjectEngine(workspace) → TsMorphEngine
  │   if file provided: validates existence + workspace boundary
  ▼ getTypeErrors() (src/operations/getTypeErrors.ts)
  │   delegates to engine.getTypeErrors(file, scope, tsconfig)
  │
  ├─ single-file
  │     getDiagnosticServiceForFile(file) → the config's diagnostic service,
  │       adding the file to its script set when the tsconfig excludes it
  │     getSemanticDiagnostics(file)
  │
  └─ project-wide
        tsConfigPath = the named tsconfig, or findTsConfig(workspace)
        program = the diagnostic service's program
        seed = the project's pre-walk file set (null when there is no tsconfig)
        checked = typeCheckedFiles(seed, walked, program) → the import closure,
                  or the walked set when there is no tsconfig
        getSemanticDiagnostics per member the program contains
        describeCheckedScope(checked, walked, …) → checked / unchecked

  filter: DiagnosticCategory.Error only; take first 100; set truncated if more exist
  for each diagnostic: top-level message only (chain[0]); convert to 1-based line/col
  ▼ result { status, diagnostics[], errorCount, truncated, checked?, unchecked? }
```

## Technical decisions

**Why errors only, not warnings?**
Agents act on diagnostics. Warnings are informational and rarely actionable in an automated workflow — including them would add noise and consume context window for no benefit.

**Why cap at 100?**
A project with hundreds of type errors is usually in a broken state where individual diagnostics are less useful. The cap keeps response size bounded. `errorCount` preserves the signal that more exist.

**Why top-level message only?**
For simple mismatches, the top-level message is a short, self-contained sentence. For deeply nested generic mismatches, the chain can be 4–5 levels; returning the full chain would produce hundreds of characters of concatenated context. The top node is always the most specific description of *what* is wrong.

## Implementation notes

**`getTypeErrors` routes through `Engine`, not `TsMorphEngine` directly.**
The dispatcher calls `getProjectEngine(workspace)`, which builds the daemon's `TsMorphEngine`; the operation takes the `Engine` port and delegates `getTypeErrors(file, scope, tsConfigPath)`. It is a thin wrapper that validates inputs.

**`getTypeErrorsForFiles` refreshes every file before querying any of them.**
Post-write diagnostics would otherwise see content cached from before the write. The refreshes are hoisted out of the query loop deliberately: `Engine.refreshFile` is a per-file contract, and an engine may satisfy it by dropping a whole cached project, so interleaving refresh and query rebuilds that project once per modified file.

**The check offers every path the dispatch wrote, and the engine decides what it holds.**
`getTypeErrorsForFiles` filters by extension only when choosing what to *query*. Filtering before the refresh loop as well leaves a written `.js` module stale: the module reaches the program its `.ts` importer is checked against, so the importer is reported against text that has changed on disk, while a cold engine reports the real error. An extension whitelist in the daemon is the wrong layer for this decision (see the constraint further down, which names the other way it fails) — the daemon offers a path and the engine answers for it.

**Parsed source files outlive the service that read them, and are evicted per file.**
`DiagnosticServiceCache` (`src/ts-engine/project/diagnostic-service.ts`) holds one entry per tsconfig
carrying both the `DiagnosticService` and the `Map<string, ts.SourceFile>` its compiler host
parses into. The parse map is what makes a rebuild cheap: dropping the service alone re-reads
one file, dropping the entry re-reads all of them. Measured on this repo (753 source files),
the post-write check went from ~540 ms to ~45 ms on the CLI path.

Retention is only correct while every change to a file evicts its parse, and there are three
signals, not two:

- `TsMorphEngine.invalidateProject` drops the whole entry — parses included.
- `TsMorphEngine.refreshFile` drops one parse and the service, keeping the rest. The watcher's
  `change` path uses it for external edits.
- `TsMorphEngine.evictDiagnosticParse`, called for **every source file the daemon writes**, via
  the `onMutated` observer on `RecordingFileSystem` (`src/daemon/self-write-state.ts`). This is
  the one that is easy to lose: most operations emit no invalidation of their own. `rename`
  emits none, and the importer rewrites behind every move go through `scope.writeFile` and emit
  none, so before this existed a move left every rewritten importer serving pre-move text — a
  fabricated TS2307 naming a specifier the file no longer contained.

The write path has a second signal, on the compiler side of the same observer: `dispatchRequest`'s
`finally` drains the paths that dispatch wrote — the pending set the `onMutated` hook also feeds —
into `engine-provider.ts`'s `refreshWrittenFile`, which re-reads each one into the loaded engine:
`TsMorphEngine.refreshWrittenFile` re-reads the file into the cached project, leaving the rest of
the engine's state alone. The split is what keeps it cheap: the eviction above has already run for
these paths, and the post-write check has rebuilt the diagnostic program from the current text, so
evicting the parse again would discard a program that is already correct.

`refreshFile` and `refreshWrittenFile` are two contracts. `refreshFile` is the check's refresh, and
the engine may drop whatever it holds for the path, which is why the check refreshes every path
before querying any of them. `refreshWrittenFile` is the per-path repair the drain applies to
everything a dispatch wrote, and keeps the rest of the engine's state. `TsMorphEngine.refreshFile`
is the pair: `refreshWrittenFile` for the ts-morph project, then the diagnostic parse and service
for that file's tsconfig.

The post-write check covers `.ts`, `.tsx`, `.mts` and `.cts` — `TYPECHECK_EXTENSIONS`. `.js`/`.jsx`
are outside it because whether they are checkable depends on `allowJs`. A path the program does not
hold — a gitignored file, or one under `SKIP_DIRS` — is added to the service's script set on demand
by `getDiagnosticServiceForFile` before the query, the same move `ensureProject` makes on the
ts-morph side. A path the host cannot read stays absent from the program, and querying it throws
`Could not find source file`, which the dispatcher surfaces as `INTERNAL_ERROR`.

**A project-wide check reports the closure.**
`typeCheckedFiles`' closure over the compiled program is the whole scope: `checked` is that set,
`describeCheckedScope` counts it, and the diagnostic loop is handed the same set, so a file counted
as checked is a file that was diagnosed. The walked set — `program.getSourceFiles()` — is what
`unchecked` derives from, so a file outside the closure but inside the walked set still reads as
unchecked.

The closure is not filtered by `isOwnWorkspaceFile`, so a file under `node_modules/` that an
included file imports is diagnosed — what `tsc` does for a non-declaration file in its program.
Only the `checked.files` *count* excludes dependencies, so such a file is reported without being
counted.

The drain runs at the end of the dispatch because `refreshFromFileSystemSync` replaces a node
tree the in-flight operation still holds references into (see the constraint below). A file the
operation deleted reaches it too: `refreshFromFileSystemSync` returns `Deleted` and forgets the
source file rather than throwing.

Two constraints on the write-path signal:

- **The write-time observer evicts the diagnostic parse only.** `refreshFile` additionally calls
  ts-morph's `refreshFromFileSystemSync()`, which replaces a node tree that operations hold
  references into while they are mid-write (`persistSourceFile`, `move-symbol`). Calling it from
  that observer trades this bug for a worse one — which is why the ts-morph refresh is deferred
  to the end-of-dispatch drain above, once the operation has returned.
- **It offers every mutation and lets the cache decide.** `DiagnosticServiceCache.refreshFile`
  drops the cached service only when a parse was actually evicted, so a `.md` or `.json` write
  costs a map lookup. An extension whitelist in the daemon was tried first and was wrong twice
  over: it is engine knowledge in the wrong layer, and it silently missed `.mts`/`.cts`, which
  the program parses but the importer-rewrite extension set does not name.

Because the eviction lives in the daemon's decorated filesystem, an engine driven over a bare
`NodeFileSystem` does not get it. Tests that need the real behaviour must build their scope over
`createSelfWriteState`, as the `moveFile`/`moveDirectory` cases do.

**The workspace file set is deliberately wider than the compiled program.**
`TsMorphEngine.addWorkspaceFiles` adds every `.ts`/`.tsx`/`.js`/`.jsx` file under the workspace to the ts-morph project regardless of `allowJs`, so a `.js` file that is never type-checked still gets navigation and import rewriting — that is what lets a `moveFile` repoint a `.js` importer. Editors draw the same distinction: a `.js` file in a TS project with `allowJs` off gets language features but no diagnostics.

**Project-wide mode must therefore filter to program members before asking for diagnostics.**
`getSemanticDiagnostics` throws (`Could not find source file`) for any path the program does not contain, so `tsGetTypeErrorsForProject` skips anything `program.getSourceFile(filePath)` does not resolve. Filter on program membership, never on the file extension: a project with `allowJs: true` has its `.js` files *in* the program and their errors must still be reported.

**Diagnostics do not follow the workspace walk — but the answer is not the tsconfig's file list either.**
`typeCheckedFiles` (`src/ts-engine/type-errors/type-check-scope.ts`) closes the tsconfig's roots over the program's own module resolution and reports only what that reaches. Both halves matter. Following the walk means judging test files and scripts under compiler options meant for other files: measured on this repo, 251 reported errors against 2, with `pnpm check` green — 99% of them artefacts, and the 100-diagnostic cap entirely consumed by them. But filtering to `parseJsonConfigFileContent`'s raw `fileNames` under-reports instead: a file outside `include` that an included file imports is part of the program and `tsc` does report it. The closure is what makes both true at once.

**The shared rule must compute the closure rather than select from a prepared set.**
An earlier shape took two prepared file sets and picked one, which left each caller to get the closure right alone — and it did not: a set seeded from the tsconfig's raw `fileNames` is not closed, so the imported-but-excluded files the rule exists to keep were silently dropped. If a change makes the shared module take a set instead of computing one, this defect comes back.

**The closure walks `SourceFile.imports` and `Program.getResolvedModule`, neither of which is in TypeScript's public `.d.ts`.**
Both exist at runtime and are what the compiler itself uses. The public alternative — `ts.preProcessFile` plus `ts.resolveModuleName` — reimplements module resolution and can disagree with what the program actually did, which would be a subtler wrong answer than depending on an internal. The failure mode to watch is silent: if an upgrade made `getResolvedModule` return `undefined` rather than throw, the closure would quietly shrink and project-wide would go back to under-reporting. The scenarios covering an excluded-but-imported file are what turn that into a red run instead.

**A `tsconfig` argument names the config a project-wide check runs under.**
`getTypeErrors` declares both `file` and `tsconfig` as path params; the `tsconfig` role is validated by `assertTsConfigFile` — exists and is not a directory — before the operation runs. Without one, `findTsConfig(workspace)` discovers the config from the workspace root.
