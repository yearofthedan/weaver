# Internals: the type check after a write

**Audience:** contributors changing the type check after a write, or the caches behind it.
**Purpose:** how the check gets its answer, and what keeps that answer current after a write.

## How it works

```
a write operation returns, having recorded the files it modified
  │
  ▼ dispatchRequest (src/adapters/daemon/server/dispatcher.ts)
  │   getTypeErrorsForFiles(engine, result.filesModified, scope)
  │   unless the request passed checkTypeErrors: false
  ▼ engine.getTypeErrors(file), once per modified file
  │     getTypeErrorsForFile(file) → the semantic diagnostics of the config that
  │       can judge the file, or null when none can
  │     CompilerProcess.ask(candidate, query): the config's program in the tsc --api
  │       process, built from the process's own parse of the config

  filter: DiagnosticCategory.Error only; take the first 100; errorCount is the true total
  for each diagnostic: top-level message only; 1-based line/col
  ▼ engine result { diagnostics[], errorCount }, once per modified file
  ▼ getTypeErrorsForFiles sums the counts, concatenates the diagnostics up to 100, sets
      typeErrorsTruncated when the total is above that, and lists every written TypeScript
      file no candidate could judge in filesNotTypeChecked
```

## Which config judges a written file

A `tsconfig.json` is a candidate, and so is a config reached through a `references` chain; a
`tsconfig*.json` sibling only when the config it parses to declares `files` or `include`, which an
`extends` target's own declaration also satisfies. Candidates are ordered nearest folder first, and
a config that holds only `references` is ranked after the configs it references, so one of them that
names the written file wins. The written file is judged by the first candidate whose file list names
it, else by the first whose program reaches it through an import. What the walk costs, and why its
import-reach pass stays, is in
[the coverage-walk cost spike](../specs/20261227-coverage-walk-cost-spike.md).

A candidate is asked through `CompilerProcess.ask`, which answers `undefined` when the config cannot
be used at all: the process has gone, or the config's program carries TS5102 or TS5108, the codes for
an option TypeScript 7 removed (`baseUrl`, `moduleResolution: node`). The walk stops at the first
such candidate, because a refused program holds less than the config names — 7.1 drops a file it
reaches only through `baseUrl` — so a later config's answer would not say whether this one should
have judged the file. Everything the walk cannot judge, for either reason, goes to
`filesNotTypeChecked` and the response is `warn`.

A file listed in `filesNotTypeChecked` is one no candidate could judge, which is not the same as "no
tsconfig covers it". The walk considers at most 20 configs, and a `tsconfig*.json` sibling is a
candidate only when the config it parses to declares `files` or `include` — an `extends` target's
own declaration counts — so a config the walk did not reach can still cover a file listed there. When
a config extends a target the walk cannot read — one not named `.json`, one over 256 KiB, or one that
is not a regular file such as a FIFO — the walk refuses it, and the program is then built from the
walk's own parse, so the compiler process never opens the target.

## Technical decisions

**Why errors only, not warnings?**
Agents act on diagnostics. Warnings are informational and rarely actionable in an automated workflow — including them would add noise and consume context window for no benefit.

**Why cap at 100?**
A project with hundreds of type errors is usually in a broken state where individual diagnostics are less useful. The cap keeps response size bounded. `errorCount` preserves the signal that more exist.

**Why top-level message only?**
For simple mismatches, the top-level message is a short, self-contained sentence. For deeply nested generic mismatches, the chain can be 4–5 levels; returning the full chain would produce hundreds of characters of concatenated context. The top node is always the most specific description of *what* is wrong.

## Implementation notes

**`getTypeErrorsForFiles` refreshes every file before querying any of them.**
Post-write diagnostics would otherwise see content cached from before the write. The refreshes are hoisted out of the query loop deliberately: `Engine.refreshFile` is a per-file contract, and an engine may satisfy it by dropping a whole cached project, so interleaving refresh and query rebuilds that project once per modified file.

**Every write makes every program stale.**
`CompilerProcess` keeps one program per tsconfig. A write marks all of them stale, because it can change what a program resolves to without touching a file the program holds: a new file, a symlink, a `package.json`. The next check of a config builds a new program.

The mark comes from the `onMutated` observer on the daemon's `RecordingFileSystem`, so an operation that writes through its `WorkspaceScope` needs no invalidation of its own. An engine driven over a bare `NodeFileSystem` does not get it: a test that needs it builds its scope over `createSelfWriteState`, as the `moveFile` cases do.

**The ts-morph project is refreshed after the operation returns, never from `onMutated`.**
`refreshFromFileSystemSync()` replaces a node tree that a running operation still holds references into (`persistSourceFile`, `move-symbol`). `dispatchRequest` therefore passes the written paths to `refreshWrittenFile` at the end of the dispatch.

**`refreshFile` and `refreshWrittenFile` are different contracts.**
`refreshFile` may drop anything the engine holds for the path, including its programs. `refreshWrittenFile` re-reads one file into the ts-morph project and keeps the rest.

**The check covers `.ts`, `.tsx`, `.mts` and `.cts` (`TYPECHECK_EXTENSIONS`).**
`.js` and `.jsx` are outside it because whether they are checkable depends on `allowJs`.

**The workspace file set is deliberately wider than the compiled program.**
`ProjectHost.addWorkspaceFiles` adds every file under the workspace whose extension is in `TS_EXTENSIONS` to the ts-morph project regardless of `allowJs`, so a `.js` file that is never type-checked still gets navigation and import rewriting — that is what lets a `moveFile` repoint a `.js` importer. Editors draw the same distinction: a `.js` file in a TS project with `allowJs` off gets language features but no diagnostics.
