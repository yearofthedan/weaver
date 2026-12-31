# Internals: Filesystem Watcher

**Audience:** contributors changing the watcher, the check at request start, or how the daemon treats its own writes.
**Purpose:** How the daemon detects out-of-band file changes and keeps its engine state fresh.
**Related:** [daemon.md](./daemon.md), [../architecture.md](../architecture.md)

## Problem

The daemon loads its TypeScript project graph on the first request that needs it and keeps it in memory. If files change outside of the daemon's own operations — the user edits in their editor, runs a code generator, switches git branches — the engine's in-memory state goes stale silently. A tool call answered from it would use wrong symbol positions, miss new files, or still see deleted ones. `rename` and `move-file` splice those positions into text read fresh from disk, so for them a stale position is a corrupt write.

## Solution

Two paths bring the engine up to date, and both end in the same two invalidation calls:

- **The check at request start** compares the files the daemon knows about with the disk before each request runs, so an edit made just before the request is seen. See [Check at request start](#check-at-request-start).
- **The watcher**, `src/adapters/daemon/freshness/watcher.ts`, uses **chokidar** (Node.js file-watching library) to watch the workspace root. File events are debounced, then routed by event type. It is the only path that sees a file nothing has recorded yet, such as a new one.

## Event flow

```
Out-of-band file change (editor, git, codegen…)
         │
         ▼ OS kernel (inotify / kqueue / FSEvents)
    chokidar FSWatcher
         │  filter 1: extension ∈ TS_EXTENSIONS   (see Extension selection)
         │  filter 2: no path segment ∈ SKIP_DIRS  (node_modules, dist, .git…)
         │
         ▼ debounce 200 ms — last event type wins per file path
         │
         ▼ ledger: was this the daemon's own write?  (see Daemon own-writes)
         │         yes ──► drop, invalidate nothing
         │
         ▼ "change" / "unlink": does the disk differ from the recorded stamp?
         │         no ──► drop, a request already picked the change up
         │
         ├─ "change" ──► invalidateFile(path)
         │                   │
         │                   └─ TsMorphEngine → refreshFile(path)
         │                          (one source file; the check's programs marked stale)
         │
         └─ "add" / "unlink" ──► invalidateAll()
                                     │
                                     └─ project engine singleton = undefined

Next tool call arriving at the daemon socket
         │
         ▼ dispatchRequest()
    syncWithDisk()  →  invalidateFile / invalidateAll for each known file
         │              whose stamp differs from the disk
         ▼
    getProjectEngine(workspace)
         │
         ├─ engine is undefined  →  build a fresh TsMorphEngine
         │                          (project graph rebuilt lazily from tsconfig)
         │
         └─ engine exists  →  use the cached instance
                               (already refreshed by invalidateFile above)
         │
         ▼ operation executes with up-to-date project graph
```

## Invalidation strategy

| Event | Trigger | Strategy | Reason |
|-------|---------|----------|--------|
| `change` | file content edited | Selective (`refreshFile`) | Project graph structure unchanged; cheap to update one node |
| `add` | new file created | Full engine drop | New file may be included by tsconfig; project graph is structurally stale |
| `unlink` | file deleted | Full engine drop | Source file node must be removed; no ts-morph API for single-file removal |

Lazy rebuild: the engine is not rebuilt immediately on invalidation. The cost is paid on the next incoming tool call. This keeps watcher latency near zero — the same model most LSP servers use.

## Check at request start

`dispatchRequest` calls `syncWithDisk` (`src/adapters/daemon/freshness/sync-with-disk.ts`) before it looks at the request. The daemon holds a stamp per file, made of its mtime, size and inode (`src/adapters/daemon/freshness/disk-stamps.ts`), and the check compares each one with a fresh `stat`:

| Recorded | On disk now | Action |
|----------|-------------|--------|
| present | present, same stamp | none |
| present | present, different stamp | `invalidateFile(path)` |
| present | missing | `invalidateAll()` |
| missing | present | `invalidateAll()` |

`runDaemon` records a stamp for every workspace source file before the socket opens. After that a stamp is updated when the daemon writes the file, so the next request does not mistake the write for an outside edit, and when the check or the watcher finds a change.

The watcher checks the stamp too, so an edit that a request has already picked up does not cost a second refresh when its event arrives. An `add` event always drops the engine.

Every dispatched request pays one `stat` per known file: 0.4–1.3 ms for this repository's 312 files (measured 2026-12-24).

What the check does not see:

- **A file added outside weaver**, until the watcher's `add` event arrives. It has no stamp to compare.
- **A gitignored source file that a tsconfig includes**, until weaver writes it or the watcher reports it. The files recorded at startup come from `walkFiles`, which leaves gitignored files out.
- **A file the watcher ignores**, by extension or because it is under `SKIP_DIRS`, such as a declaration file in `node_modules`. The watcher never reports it either.
- **An edit that leaves all three parts of the stamp the same**: an in-place edit to the same size, within one filesystem timestamp tick of the recorded stamp. The watcher checks the same stamp, so it misses this edit too, and the old text stays until the file changes again or the engine is rebuilt.

When two loaded projects hold the same file, an edit refreshes only the project of the file's nearest tsconfig, and the other keeps the old text. This is a limit of `invalidateFile`, so it applies to the watcher too.

## Extension selection

The watcher watches `TS_EXTENSIONS` — `.ts` `.tsx` `.mts` `.cts` `.js` `.jsx`.

Extension constants are shared with the file-walk module, which also owns `SKIP_DIRS`. The watcher reuses both — all "what files matter" knowledge lives in one place.

## Daemon own-writes

The daemon's own operations write files to disk, and those writes come back as watcher events ~200ms later — indistinguishable, at the filesystem, from someone editing in an editor. By then the daemon has already brought the engine to the text it wrote, whatever `checkTypeErrors` says, so acting on those events would discard correct state; the signals that do it are in [post-write-type-check.md](post-write-type-check.md), under "Implementation notes". A write with the check suppressed is covered by the end-of-dispatch drain, which re-reads each written path into the cached project. With the check on, `getTypeErrorsForFiles` refreshes the project engine itself.

The daemon recognises its own writes and skips invalidating for them. Every dispatcher operation writes through one shared `RecordingFileSystem` (`src/adapters/daemon/freshness/daemon-self-writes.ts`), which reports each mutation to a `SelfWriteLedger`; `buildWatcherCallbacks` consults that ledger before calling `invalidateFile` or `invalidateAll`.

**Recognition is by content, not by a time window.** The ledger records a SHA-1 of each path's content immediately after the daemon writes it (a directory records a fixed marker), and suppresses an event only while the file's current content still hashes to that value. A window would have to exceed the ~1.2s these events take to arrive, and a genuine external edit landing inside it would be dropped, leaving a stale compiler serving wrong answers. Comparing content holds at any timestamp granularity: an edit that lands on top of the daemon's write, even within the same clock tick, changes the hash and is not suppressed as the daemon's own. The stamp check that follows can still miss it, as [Check at request start](#check-at-request-start) lists. A matched entry is consumed. A second `change` or `unlink` event for the same untouched path is then dropped by the stamp check, and a second `add` drops the engine.

**A directory rename is ledgered per file.** The watcher never reports a directory — it reports one `unlink` per child at the old path and one `add` per child at the new one — so `RecordingFileSystem` expands a directory rename into its constituent files. Recording only the two directory paths suppresses nothing on the operation with the largest event burst.

Two properties keep this safe:

1. **Mutex serialisation** — the daemon processes one request at a time via a promise-chain mutex declared once in `runDaemon`, so it is global across connections, not per socket. Watcher callbacks are synchronous and can only fire *between* requests, never mid-operation.

2. **Drop affects the next call only** — `invalidateAll()` sets the engine singleton to `undefined`. An executing request holds its engine in local scope, so a drop only affects the next `getProjectEngine()`.

### A burst of events is not N rebuilds

Invalidation is a `Map.delete` and the rebuild is lazy, so a burst coalesces on its own: the deletes are free, and the next query pays for one rebuild however many events preceded it. Most invalidations in a burst hit an already-empty cache.

What costs time is a burst *separated* by a query. `add` and `unlink` for a moved file are different paths, so the per-path debounce never merges them and they arrive as two waves; each wave discards whatever the query between them rebuilt. Suppression is aimed at that, which is why a per-file refresh on the `change` path would not help — that path already costs almost nothing.

## Shutdown

`watcher.stop()` is called when the daemon shuts down, on a signal or [on its own](daemon.md#lifecycle). It clears all pending debounce timers and calls `chokidar.close()` to release OS file-watch handles.
