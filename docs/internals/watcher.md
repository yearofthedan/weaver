# Internals: Filesystem Watcher

**Purpose:** How the daemon detects out-of-band file changes and keeps its engine state fresh.
**Related:** [daemon.md](./daemon.md), [../architecture.md](../architecture.md)

## Problem

The daemon loads its TypeScript project graph once at startup. If files change outside of the daemon's own operations — the user edits in their editor, runs a code generator, switches git branches — the engine's in-memory state goes stale silently. The next tool call may use wrong symbol positions, miss new files, or still see deleted ones.

## Solution

`src/daemon/watcher.ts` uses **chokidar** (Node.js file-watching library) to watch the workspace root. File events are debounced, then routed to one of two invalidation paths depending on the event type.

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
         ├─ "change" ──► invalidateFile(path)
         │                   │
         │                   └─ TsMorphEngine → refreshFile(path)
         │                          (one source file + its diagnostic parse)
         │
         └─ "add" / "unlink" ──► invalidateAll()
                                     │
                                     └─ project engine singleton = undefined

Next tool call arriving at the daemon socket
         │
         ▼ dispatchRequest()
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

## Extension selection

The watcher watches `TS_EXTENSIONS` — `.ts` `.tsx` `.mts` `.cts` `.js` `.jsx`.

Extension constants are shared with the file-walk module, which also owns `SKIP_DIRS`. The watcher reuses both — all "what files matter" knowledge lives in one place.

## Daemon own-writes

The daemon's own operations write files to disk, and those writes come back as watcher events ~200ms later — indistinguishable, at the filesystem, from someone editing in an editor. By then the daemon has already brought the engine to the text it wrote, whatever `checkTypeErrors` says, so acting on those events would discard correct state; the signals that do it are in [post-write-type-check.md](post-write-type-check.md), under "Implementation notes". A write with the check suppressed is covered by the end-of-dispatch drain, which re-reads each written path into the cached project. With the check on, `getTypeErrorsForFiles` refreshes the project engine itself.

The daemon recognises its own writes and skips invalidating for them. Every dispatcher operation writes through one shared `RecordingFileSystem` (`src/daemon/self-write-state.ts`), which reports each mutation to a `SelfWriteLedger`; `buildWatcherCallbacks` consults that ledger before calling `invalidateFile` or `invalidateAll`.

**Recognition is by content, not by a time window.** The ledger records a SHA-1 of each path's content immediately after the daemon writes it (a directory records a fixed marker), and suppresses an event only while the file's current content still hashes to that value. A window would have to exceed the ~1.2s these events take to arrive, and a genuine external edit landing inside it would be dropped, leaving a stale compiler serving wrong answers. Comparing content holds at any timestamp granularity: an edit that lands on top of the daemon's write, even within the same clock tick, changes the hash and is never swallowed. A matched entry is consumed, so a *second* event for the same untouched path invalidates normally.

**A directory rename is ledgered per file.** The watcher never reports a directory — it reports one `unlink` per child at the old path and one `add` per child at the new one — so `RecordingFileSystem` expands a directory rename into its constituent files. Recording only the two directory paths suppresses nothing on the operation with the largest event burst.

Two properties keep this safe:

1. **Mutex serialisation** — the daemon processes one request at a time via a promise-chain mutex declared once in `runDaemon`, so it is global across connections, not per socket. Watcher callbacks are synchronous and can only fire *between* requests, never mid-operation.

2. **Drop affects the next call only** — `invalidateAll()` sets the engine singleton to `undefined`. An executing request holds its engine in local scope, so a drop only affects the next `getProjectEngine()`.

### A burst of events is not N rebuilds

Invalidation is a `Map.delete` and the rebuild is lazy, so a burst coalesces on its own: the deletes are free, and the next query pays for one rebuild however many events preceded it. Most invalidations in a burst hit an already-empty cache.

What costs time is a burst *separated* by a query. `add` and `unlink` for a moved file are different paths, so the per-path debounce never merges them and they arrive as two waves; each wave discards whatever the query between them rebuilt. Suppression is aimed at that, which is why a per-file refresh on the `change` path would not help — that path already costs almost nothing.

## Shutdown

`watcher.stop()` is called when the daemon shuts down, on a signal or [on its own](daemon.md#lifecycle). It clears all pending debounce timers and calls `chokidar.close()` to release OS file-watch handles.
