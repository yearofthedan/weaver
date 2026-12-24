# Internals: Daemon

**Purpose:** Lifecycle, discovery, and how the operation commands connect to the daemon.

User-facing reference: [docs/commands/daemon.md](../commands/daemon.md), [docs/commands/stop.md](../commands/stop.md).

## Why it exists

Two requirements conflict if you try to solve them in a single process-per-session model:

1. **Low startup latency** — loading a TypeScript project into memory is expensive. Paying that cost on every agent session makes the first tool call slow.
2. **Persistence across sessions** — the project graph stays loaded between sessions so subsequent sessions start instantly.

The daemon solves both: load once, stay alive.

## Lifecycle

```
weaver daemon --workspace /path/to/project
  ├── resolve and validate workspace path
  ├── record the stamp of every workspace source file   ← before a request can load the engine
  ├── register SIGTERM/SIGINT shutdown handlers   ← before anything discoverable
  ├── write lockfile with PID
  ├── open Unix socket at ~/.cache/weaver/<workspace-hash>.sock
  ├── start filesystem watcher for the workspace
  └── write ready signal to stderr, wait for connections
```

The daemon does not exit when all client sessions disconnect. It runs until one of these, each of which takes the same `shutdown` path in `runLifecycle` and exits 0:

- **A signal**: SIGTERM or SIGINT, from `weaver stop`, a build-id mismatch, or the user.
- **30 minutes with no connection or request.** Every socket connection and every request line starts the 30 minutes again, `ping` included, so a daemon that `ensureDaemon` has just pinged is still there for the request that follows, and a client that keeps one connection open is not cut off while it is sending. The exit is skipped while a request is queued or running.
- **The workspace is gone.** The root no longer exists, or the directory at its path has a different inode from the one at startup: it was moved, or deleted and cloned again, and the watcher is on the old tree. A root that cannot be read for another reason, such as a permission error, does not count as gone.

`startExitWatch` (`src/daemon-lifecycle/exit-watch.ts`) checks the last two every 60 s on an `unref()`'d interval, so either exit can land up to a minute late. 30 minutes because the two mistakes cost different amounts: an exit taken too early costs the next call one cold start of a few seconds, and an exit not taken holds hundreds of megabytes for days. Neither number is configurable. The workspace is polled so that the check does not rest on how chokidar reports a removed root.

The inode check has a limit: a filesystem may give a new directory the number a deleted one had. On ext4, removing a small tree and creating its root again straight away returned the same inode 20 times out of 20 (measured 2026-12-23), and never on tmpfs. A delete and re-clone that both land between two checks can therefore go unnoticed. The daemon then stays until it is stopped, replaced by a new build, or idle for 30 minutes, and since every connection or request starts those 30 minutes again, a workspace in regular use keeps it. The risk is stale answers, if the watcher does not carry over to the new tree. On a flat two-file workspace it did: the surviving daemon answered correctly for the recreated tree and picked up later edits (measured 2026-12-23). Larger trees have not been measured. After `weaver stop`, the next command starts a fresh daemon.

`shutdown` removes the socket, lockfile and log only when the lockfile holds this daemon's own pid. Two cold spawns at once leave two daemons for one workspace, with the second's files in place of the first's, and the first must not delete them when it exits. It also skips `server.close()` in that case, because closing a Unix socket server unlinks its path whoever bound it last. The paths are the ones captured at startup: `daemonFiles` hashes the workspace's realpath, which cannot be resolved once the root is gone.

The engine is loaded lazily on the first request; the dispatcher resolves it through `getProjectEngine(workspace)` (`src/daemon-freshness/engine-provider.ts`).

## Daemon discovery

An operation command locates the daemon for a workspace using a socket file at a deterministic path derived from the workspace root (`src/daemon-lifecycle/paths.ts`). A corresponding lockfile records the daemon PID so stale sockets can be detected.

If the socket file exists but the process is not running (stale lockfile), the stale socket and lockfile are removed and a new daemon is spawned.

## Auto-spawn

An operation command auto-spawns the daemon if none is running for the workspace. The spawned daemon runs as a detached, unref'd child process so it outlives the command that created it. Once the ready signal arrives, `spawnDaemon` destroys the child's piped stderr as well as calling `child.unref()`: the pipe is a separate handle, and leaving it open keeps the parent's event loop alive.

Every operation command calls `ensureDaemon` before sending its request. If the daemon has died or exited, the call spawns a new one, and returns `DAEMON_STARTING` if the socket refuses the connection or the call times out (`classifyDaemonError`, `src/adapters/cli/classify-error.ts`).

## Readiness

The daemon signals readiness by writing to stderr after the project graph is fully loaded:

```json
{ "status": "ready", "workspace": "/absolute/path/to/project" }
```

`spawnDaemon` waits for this line before the command sends its request.

## Request serialisation

The daemon processes one request at a time using a promise-chain mutex in `request-queue.ts`. Concurrent socket connections are queued rather than interleaved. This prevents concurrent mutations from corrupting the in-memory project graph.

A request whose handling throws is reported and logged, and does not stop the requests behind it: the queue catches the failure, so the next enqueue still runs. The failure path writes no response — `logger.log` is the last statement of `handleSocketRequest`, so a throw can follow a successful `socket.write`, and a second write would splice another JSON line into that connection's stream for the client to misparse; a request that dies before its write is answered by the client's own timeout. The reporter is the last line of defence and must not throw, or it re-poisons the chain. A non-verbose daemon has no logger, so a failed request is dropped silently.

## Path params

Each operation declares its path params in `OPERATION_SPECS` (`src/daemon/operation-specs.ts`), which the dispatcher and the CLI both read. A declaration is a `[name, role]` pair: the name is a top-level key (`file`) or one key per element of an array (`edits[].file`), and the role is `source`, `destination` or `opaque`.

The daemon validates every path a declaration names against the workspace boundary. Resolution happens before the request exists: `resolveRelativePaths` runs in the CLI before it sends, and again in the scenario runner. A client speaking the socket protocol directly sends absolute paths — a relative value reaches the boundary check unresolved, where it is compared against the daemon's own working directory rather than the request's workspace.

## Filesystem watcher

Implemented in `src/daemon-freshness/watcher.ts` using chokidar.

- Watches the workspace root.
- Filters to `TS_EXTENSIONS` — `.ts`, `.tsx`, `.mts`, `.cts`, `.js`, `.jsx`.
- Debounces file events (200ms) to avoid thrash during save bursts.
- Skips events for writes the daemon made itself. Those writes are observed twice: the retained diagnostic parse is evicted as the write lands, and the engine is brought to the written text at the end of the dispatch that wrote. Neither is gated on the post-write type check, so a write that suppresses it still reaches the ts-morph project and the diagnostic program.
- The self-write ledger tracks at most 1,000 paths. The largest single operation measured on a real app wrote about 22 files, so a directory move ten times that size still fits and eviction engages only on a pathological run.
- Calls `invalidateFile(path)` on content changes, unless a request has already picked the change up.
- Calls `invalidateAll()` on add events, and on remove events a request has not already picked up.

The watcher keeps provider state fresh when files are edited outside weaver (editor saves, generators, branch switches). Each request also compares the known files with the disk before it runs, so it does not wait for the debounce. Full behavior, that check and its limits are documented in [watcher.md](watcher.md).

## Memory

The daemon holds two programs per tsconfig: a ts-morph project for navigation and refactors, and a `ts.Program` in `DiagnosticServiceCache` (`src/ts-engine/project/diagnostic-service.ts`) for the type check after a write, each with a retained `parsed: Map<string, ts.SourceFile>`. Measured on this repo after cold start: 524 MB after a ts-morph-only `find-references`, 876 MB once the diagnostic program is built, 1342 MB with a second tsconfig — the diagnostic half is roughly 350 MB per tsconfig. Those figures were recorded while the whole-project check existed, which built the program and queried every file in it, so for the write's check they are an upper bound.

`startIdleTimer` (`src/daemon-lifecycle/idle-eviction.ts`) drops that diagnostic half after 5 minutes with no dispatch: `engine-provider.ts`'s `evictAllDiagnosticParses` reaches `TsMorphEngine.evictAllDiagnosticParses` → `DiagnosticServiceCache.evictAll`, which clears the cache outright. Only the diagnostic program is dropped; the ts-morph project stays warm, so `find-references`, `rename` and `get-definition` do not reload. The next check pays one rebuild: measured 2026-09-12 on this repo, a single-file check costs ~550 ms, against 5–9 ms warm.

One boundary. The idle path inherits the restriction `evictDiagnosticParse` already has on the write path — only the diagnostic half is evicted, and the ts-morph project is untouched. And the timer is reset by `dispatchRequest` after the request completes, so any operation request holds the parses in memory; `ping` short-circuits in `handleSocketRequest` and never reaches the dispatcher, so a health check does not.

The check polls every 60 s and `unref()`s its interval, so eviction can land up to a minute after the 5-minute mark, and the timer alone never keeps the process alive. RSS is a weak observation of any of this — V8 does not reliably return freed heap to the OS — so verify a rebuild (the next check re-reads from disk), not a memory figure.

**Verifying the wiring by hand, since no test can.** `runDaemon`, `handleSocketRequest` and the 5-minute timeout are all out of reach of the test lane (subprocess-only, and the constant is not injectable), so the three properties that live only in the wiring — eviction fires, the next check rebuilds, and `ping` does not reset the countdown — are checked by patching `DEFAULT_TIMEOUT_MS` down to a few seconds, rebuilding, spawning the daemon against a fixture, and driving its socket: a write that triggers a cold type check, a second write, a `ping`, then further idle past the patched timeout. The post-idle check must be slow again (the rebuild) and return the same diagnostics as the warm one. Roughly 30 seconds of wall clock.

**Verifying the exits by hand.** `exit-watch.test.ts` covers when each exit fires and `lifecycle.test.ts` what it removes, but the wiring in `runDaemon` runs only in a subprocess. On a fresh build, run any operation against a scratch workspace, delete the workspace, and within about a minute the process and its `~/.cache/weaver` files are gone. For the idle exit, patch `IDLE_TIMEOUT_MS` and `CHECK_INTERVAL_MS` in `dist/daemon-lifecycle/exit-watch.js` down to a few seconds, run an operation, send a `ping` before the timeout and see the daemon outlive the original deadline, then leave it idle and see it exit and the next operation start a new one. Rebuild afterwards.

## Implementation notes

**Project discovery is memoised per dispatch, not for the daemon's lifetime.**
`findTsConfig` (`src/utils/ts-project.ts`) memoises in a module-level Map, and `dispatchRequest` calls `resetDiscoveryCaches()` as its first statement — before `getProjectEngine`, which runs `findTsConfigForFile` while loading the project. A daemon outlives many CLI calls, so a lifetime memo makes every structural change to the project invisible: a workspace that gains or moves its `tsconfig.json` would keep resolving to the old config and serve answers computed against it.

The guarantee is "cleared at the start of each dispatch", *not* "empty when idle" — watcher callbacks fire between requests and `refreshFile` runs its own `findTsConfigForFile`, so the Map repopulates while the daemon sits idle. That is harmless; only freshness within a dispatch matters.

Invalidation is deliberately not watcher-driven. `watcher.ts` filters events by file extension, and `.json` is in no extension set, so a `tsconfig.json` create or delete reaches no callback at all — and a `tsconfig.json` created *above* the workspace root is outside the watch tree entirely. Recompute is cheap enough to make the question moot: the `findTsConfig` walk costs 0.006–0.011 ms (measured on this repo, 2026-08-09), against ~520 ms for any end-to-end CLI call. Do not "optimise" this back into a lifetime cache.

**Signal handlers are registered before the daemon becomes discoverable.**
`runLifecycle` (`src/daemon-lifecycle/lifecycle.ts`) installs the SIGTERM/SIGINT handlers before writing the lockfile or opening the socket — a daemon is stoppable by PID the instant those exist, and a signal landing before the handler is installed would kill it on the default disposition, leaving a stale socket/lockfile. `shutdown()` is safe at any startup stage, so the server and watcher are optional when it fires. The sequencing sits behind the `FileSystem` port and a `DaemonHost` (`onSignal`/`exit`) seam, so lifecycle changes are unit-tested in `lifecycle.test.ts` rather than by spawning a process.

**Test race: daemon socket not yet open when test connects.**
After spawning the daemon process, the socket file may not exist yet. Retry until it exists before sending the first socket request in tests.

**`child.pid` is the tsx wrapper PID, not the script's PID.**
When you spawn a process with `spawn('tsx', ...)`, `child.pid` is the PID of the tsx wrapper, not `process.pid` inside the script. To check if a lockfile PID is alive, use `process.kill(pid, 0)` — don't compare to `child.pid`.

**`callDaemon` failure returns `DAEMON_STARTING`.**
If the socket connection fails (daemon not yet ready), return `{ status: "error", error: "DAEMON_STARTING", message: "..." }` to the agent rather than throwing.

**`stopDaemon` is the canonical way to kill a daemon from `ensure-daemon.ts`.**
Exported from `stop-daemon.ts`. Reads the lockfile PID, sends SIGTERM, polls until `isDaemonAlive` returns false (up to 5s), then calls `removeDaemonFiles`. Avoids duplicating the kill-and-wait logic from `runStop`.

**`ping` is a meta-operation handled before `dispatchRequest`.**
`handleSocketRequest` (`src/daemon/socket-request.ts`) intercepts `method === "ping"` before calling `dispatchRequest`, returning `{ status: "success", buildId }` directly. This avoids adding `ping` to the `OPERATIONS` table and keeps the dispatcher clean of protocol-level concerns.

**`dispatchRequest` is total — the socket handler only serialises.**
Every failure, including anything an operation throws, is caught inside `dispatchRequest` and returned as a `DispatchResponse` discriminated on `status`. The handler does not map `EngineError` to a code; it owns only `PARSE_ERROR`, which describes a malformed wire message rather than a failed operation, and which is guarded at its parse site. Any other throw out of the handler is caught by the queue — see Request serialisation. A second transport therefore needs no error-shaping logic of its own. An `INTERNAL_ERROR` carries the first ten stack frames, with the workspace prefix stripped from their paths.

**A daemon is reused only if it is running the build on disk.**
`build-id.ts` (`src/daemon-lifecycle/`) defines the build as the mtime of `dist/adapters/cli/cli.js` — the entry both the CLI and the daemon it spawns run from. The daemon captures it at module load into `RUNNING_BUILD_ID` (`run-daemon.ts`) and reports it from `ping`; `ensureDaemon` compares against a fresh read and, on mismatch, calls `stopDaemon` and respawns.

Capture at load, never per request. A rebuild replaces the entry on disk while the daemon keeps serving the code it already loaded, so reading the mtime per ping would report the daemon as current at exactly the moment it went stale.

Use mtime rather than a content hash. `pnpm build` is `rm -rf dist && tsc`, so every build recreates every file and moves every mtime — including when the only change was in a module the entry does not contain, where `cli.js` comes out byte-identical. The comparison is equality only, never ordering, so clock changes cannot make a stale daemon look current. An unreadable entry counts as a mismatch.

`ensureDaemon` uses a `buildVerified` module-level flag so the check runs once per CLI process. Reset it whenever the daemon is detected as dead so the next spawn is re-verified.

**The self-dependency must stay `link:.`.** `package.json` depends on the package itself so `pnpm exec weaver` resolves in-repo. `link:` symlinks the repo root, so the bin runs the current `dist/`. `file:` instead installs a packed copy that refreshes only on `pnpm install`, which leaves `pnpm exec weaver` serving whatever was built the last time someone installed.

## Verbose logging

Opt-in per-request logging for debugging daemon issues. Disabled by default — no log file is created unless explicitly enabled.

```bash
weaver daemon --workspace /path --verbose
weaver search-text --workspace /path --verbose '{"pattern": "TODO"}'
```

Every operation takes the flag. It passes through `ensureDaemon(workspace, { fs, verbose })` to the `weaver daemon` command that `spawnDaemon` runs, so it only affects a daemon that this call spawns. A daemon that is already running keeps the setting it started with: run `weaver stop` first to change it. A respawn after a rebuild takes the setting from the call that triggers it.

When enabled, the daemon writes structured JSON log lines to `~/.cache/weaver/<workspace-hash>.log`. Each request produces one line with: timestamp, method, duration, success/failure, error details, and stack traces (with workspace paths stripped to relative).

The log file is deleted on clean shutdown (alongside socket and lockfile). On crash, it survives until the next verbose daemon for that workspace empties it at startup.

An append that takes the file past 10 MB cuts it to about its most recent half. The file is open for appending, so the kept entries and every later one land at the end whatever the size was before.

The file is `0o600`, and `~/.cache/weaver` is created `0o700`; a directory that already exists keeps the mode it has. The log is opened with `O_NOFOLLOW`: when its path is a symlink, a verbose daemon fails to start instead of emptying whatever the link points at.

## Out of scope

- Multiple workspaces per daemon — one daemon per workspace keeps state isolated
- Remote daemon — the daemon and the CLI are always co-located on the same machine
- Daemon restart on crash — process supervision is left to the developer's tooling
