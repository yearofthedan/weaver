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
  for each diagnostic: `text` is the top message; `startPosition` carries the zero-based
  line and character, reported 1-based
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
own declaration counts — so a config the walk did not reach can still cover a file listed there. A
config the walk could not read, because what it `extends` is not a regular `.json` file under 256
KiB or is a FIFO, is judged under the walk's own parse of it rather than the process's, which keeps
those reads from blocking.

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

**The check offers every path the dispatch wrote, and the engine decides what it holds.**
`getTypeErrorsForFiles` filters by extension only when choosing what to *query*. Filtering before the refresh loop as well leaves a written `.js` module stale: the module reaches the program its `.ts` importer is checked against, so the importer is reported against text that has changed on disk, while a cold engine reports the real error. An extension whitelist in the daemon is the wrong layer for this decision (see the constraint further down, which names the other way it fails) — the daemon offers a path and the engine answers for it.

**The process keeps one program per config, and a write marks them all stale.**
`CompilerProcess` (`src/ts-engine/project/compiler-process.ts`) starts one `tsc --api` process on
first use and holds one program per tsconfig in it. A program is built from the process's own parse
of the config — 7.1 parses it, so an option 6 does not know is honoured — and kept until something
marks it stale. `markStale()` bumps a generation counter rather than dropping the programs: the next
ask for a config builds a new program and releases the old one only once the new one exists, which
keeps the rebuild from re-reading what the old program was already built from. Every write marks
every config stale, because a write can change what a program resolves to without touching a file
the program holds (a new file, a symlink, a `package.json`) — the same reason the daemon has no
extension whitelist.

Three signals reach it, and `markCheckStale` folds them together:

- `TsMorphEngine.invalidateProject` — this config's own file list or options may have changed.
- `TsMorphEngine.refreshFile` — the check's refresh. The watcher's `change` path and the check at
  request start use it for external edits ([watcher.md](./watcher.md#check-at-request-start)).
- `TsMorphEngine.markCheckStale`, called for **every source file the daemon writes**, via
  the `onMutated` observer on `RecordingFileSystem` (`src/adapters/daemon/freshness/daemon-self-writes.ts`). This is
  the one that is easy to lose: most operations emit no invalidation of their own. `rename`
  emits none, and the importer rewrites behind every move go through `scope.writeFile` and emit
  none, so before this existed a move left every rewritten importer serving pre-move text — a
  fabricated TS2307 naming a specifier the file no longer contained.

The write path has a second signal, on the ts-morph side of the same observer: `dispatchRequest`'s
`finally` drains the paths that dispatch wrote — the pending set the `onMutated` hook also feeds —
into `engine-provider.ts`'s `refreshWrittenFile`, which re-reads each one into the loaded engine:
`TsMorphEngine.refreshWrittenFile` re-reads the file into the cached project, leaving the rest of
the engine's state alone. The split is what keeps it cheap: the staleness above has already been
marked for these paths, and the post-write check rebuilds its programs from the current text, so
re-reading the file into ts-morph again would change nothing the check reads.

`refreshFile` and `refreshWrittenFile` are two contracts. `refreshFile` is the check's refresh, and
the engine may drop whatever it holds for the path, which is why the check refreshes every path
before querying any of them. `refreshWrittenFile` is the per-path repair the drain applies to
everything a dispatch wrote, and keeps the rest of the engine's state. `TsMorphEngine.refreshFile`
is the pair: `refreshWrittenFile` for the ts-morph project, then a fresh candidate list for its
folder and `markCheckStale` for the programs.

The post-write check covers `.ts`, `.tsx`, `.mts` and `.cts` — `TYPECHECK_EXTENSIONS`. `.js`/`.jsx`
are outside it because whether they are checkable depends on `allowJs`. A path no config names is
still checked when a config's program reaches it through an import — a helper beside a test, say —
and reported in `filesNotTypeChecked` when none does. A path a config names but whose program does
not hold is asked for by `getSourceFile` first, so it too lands in `filesNotTypeChecked` rather than
throwing on the query.

The drain runs at the end of the dispatch because `refreshFromFileSystemSync` replaces a node
tree the in-flight operation still holds references into (see the constraint below). A file the
operation deleted reaches it too: `refreshFromFileSystemSync` returns `Deleted` and forgets the
source file rather than throwing.

Two constraints on the write-path signal:

- **The write-time observer touches the check only.** `refreshFile` additionally calls
  ts-morph's `refreshFromFileSystemSync()`, which replaces a node tree that operations hold
  references into while they are mid-write (`persistSourceFile`, `move-symbol`). Calling it from
  that observer trades this bug for a worse one — which is why the ts-morph refresh is deferred
  to the end-of-dispatch drain above, once the operation has returned.
- **Every write marks every built program stale.** A write can change what a program resolves to
  without touching a file the program holds (a new file, a symlink, a `package.json`), so
  `CompilerProcess` does not try to predict which writes matter, and the daemon has no extension
  whitelist for the same reason. The next ask rebuilds the program rather than patching it, so a
  stale answer cannot survive: a check of a covered file rebuilds one program, and a check that
  walks through candidates rebuilds one per candidate it asks
  ([measured](../specs/20261227-coverage-walk-cost-spike.md)).

Because the write-time signal lives in the daemon's decorated filesystem, an engine driven over a
bare `NodeFileSystem` does not get it. Tests that need the real behaviour must build their scope over
`createSelfWriteState`, as the `moveFile`/`moveDirectory` cases do.

**The workspace file set is deliberately wider than the compiled program.**
`ProjectHost.addWorkspaceFiles` adds every file under the workspace whose extension is in `TS_EXTENSIONS` to the ts-morph project regardless of `allowJs`, so a `.js` file that is never type-checked still gets navigation and import rewriting — that is what lets a `moveFile` repoint a `.js` importer. Editors draw the same distinction: a `.js` file in a TS project with `allowJs` off gets language features but no diagnostics.
