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
  │     getDiagnosticServiceForFile(file) → the diagnostic service of the config
  │       that covers the file, or null when no config does
  │     getSemanticDiagnostics(file)

  filter: DiagnosticCategory.Error only; take the first 100; errorCount is the true total
  for each diagnostic: top-level message only (chain[0]); convert to 1-based line/col
  ▼ engine result { diagnostics[], errorCount }, once per modified file
  ▼ getTypeErrorsForFiles sums the counts, concatenates the diagnostics up to 100, sets
      typeErrorsTruncated when the total is above that, and lists every written TypeScript
      file no candidate config covers in filesNotTypeChecked
```

## Which config judges a written file

A `tsconfig.json` is a candidate, and so is a config reached through a `references` chain; a
`tsconfig*.json` sibling only when the config it parses to declares `files` or `include`, which an
`extends` target's own declaration also satisfies. Candidates are ordered nearest folder first, and
a config that holds only `references` is ranked after the configs it references, so one of them that
names the written file wins. The written file is judged by the first candidate whose file list names
it, else by the first whose program reaches it through an import. A file no candidate covers has no
options to be judged under, so it is listed in `filesNotTypeChecked` and the response is `warn`. What
the walk costs in that case, and when to replace its import-reach pass with a resolver, is in
[the coverage-walk cost spike](../specs/20261227-coverage-walk-cost-spike.md).

A file listed in `filesNotTypeChecked` is one no candidate covered, which is not the same as "no
tsconfig covers it". The walk considers at most 20 configs, and a `tsconfig*.json` sibling is a
candidate only when the config it parses to declares `files` or `include` — an `extends` target's
own declaration counts — so a config the walk did not reach, or one whose coverage arrives through an
`extends` target weaver could not read (it reads only regular `.json` files under 256 KiB), can still
cover a file listed there. In that case the file can instead be judged under another candidate's
options.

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

**Parsed source files outlive the service that read them, and are evicted per file.**
`DiagnosticServiceCache` (`src/ts-engine/project/diagnostic-service.ts`) holds one entry per tsconfig
carrying both the `DiagnosticService` and the `Map<string, ts.SourceFile>` its compiler host
parses into, and rebuilds the service when that config's parsed options or file list differ from
the ones it was built with. The parse map is what makes a rebuild cheap: dropping the service
alone re-reads one file, dropping the entry re-reads all of them. Measured on this repo (753
source files), the post-write check went from ~540 ms to ~45 ms on the CLI path.

Retention is only correct while every change to a file evicts its parse, and there are three
signals, not two:

- `TsMorphEngine.invalidateProject` drops the whole entry — parses included.
- `TsMorphEngine.refreshFile` drops one parse and the service, keeping the rest. The watcher's
  `change` path and the check at request start use it for external edits
  ([watcher.md](./watcher.md#check-at-request-start)).
- `TsMorphEngine.evictDiagnosticParse`, called for **every source file the daemon writes**, via
  the `onMutated` observer on `RecordingFileSystem` (`src/adapters/daemon/freshness/daemon-self-writes.ts`). This is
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
is the pair: `refreshWrittenFile` for the ts-morph project, then the diagnostic parse of every
config that held the file, and a fresh candidate list for its folder.

The post-write check covers `.ts`, `.tsx`, `.mts` and `.cts` — `TYPECHECK_EXTENSIONS`. `.js`/`.jsx`
are outside it because whether they are checkable depends on `allowJs`. A path no config names is
still checked when a config's program reaches it through an import — a helper beside a test, say —
and reported in `filesNotTypeChecked` when none does. A path a config names but the host cannot read
stays absent from that config's program, and querying it throws `Could not find source file`, which
the dispatcher surfaces as `INTERNAL_ERROR`.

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
- **It offers every mutation and lets the cache decide.** `DiagnosticServiceCache.evictFile`
  drops the cached service when the write evicted a parse, or when the program had already looked
  for the written path — or a folder above it — and found nothing. The compiler host records a
  failed `fileExists`, `directoryExists` or read, so both a file moved onto a path an unresolved
  import named and a root the config lists that the host could not read are re-judged rather than
  answered by the program that searched for them. A write the program never touched, a `.md` file
  say, costs a map lookup. An extension whitelist in the daemon was tried first and was wrong twice
  over: it is engine knowledge in the wrong layer, and it silently missed `.mts`/`.cts`, which
  the program parses but the importer-rewrite extension set does not name.

Because the eviction lives in the daemon's decorated filesystem, an engine driven over a bare
`NodeFileSystem` does not get it. Tests that need the real behaviour must build their scope over
`createSelfWriteState`, as the `moveFile`/`moveDirectory` cases do.

**The workspace file set is deliberately wider than the compiled program.**
`ProjectHost.addWorkspaceFiles` adds every file under the workspace whose extension is in `TS_EXTENSIONS` to the ts-morph project regardless of `allowJs`, so a `.js` file that is never type-checked still gets navigation and import rewriting — that is what lets a `moveFile` repoint a `.js` importer. Editors draw the same distinction: a `.js` file in a TS project with `allowJs` off gets language features but no diagnostics.
