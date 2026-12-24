# daemon

Start the long-lived engine host for a workspace. Loads the project graph into memory, watches for file changes, and accepts connections from the operation commands over a Unix socket.

## When to use

- Pre-warming the engine before an agent session for low first-call latency.
- Running under a process supervisor (launchd, systemd, PM2).

If you do nothing, the first operation command for a workspace auto-spawns a daemon. The auto-spawned daemon runs detached and persists after the command ends, until it is stopped or exits on its own.

## Synopsis

```bash
weaver daemon --workspace /path/to/project [--verbose]
```

## Flags

| Flag | Required | Description |
| --- | --- | --- |
| `--workspace <path>` | yes | Workspace root. Absolute or relative to cwd. |
| `--verbose` | no | Enable per-request JSON logging at `~/.cache/weaver/<workspace-hash>.log`. A running daemon keeps the setting it started with; run [`weaver stop`](./stop.md) first to change it. |

## Output

On ready (stderr):

```json
{ "status": "ready", "workspace": "/absolute/path/to/project" }
```

The daemon does not log to stdout. It runs until SIGTERM/SIGINT, until 30 minutes pass with no connection, or until the workspace directory is deleted or moved. It checks for the last two once a minute, and the next command starts a new daemon.

## Examples

Pre-warm a workspace:

```bash
weaver daemon --workspace .
```

Stop it later:

```bash
weaver stop --workspace .
```

## Behavior

- One daemon per workspace (keyed by socket path derived from the workspace root).
- The engine is loaded lazily on the first request.
- The daemon processes one request at a time (promise-chain mutex). Concurrent socket connections queue.
- Before each request, the daemon compares the source files it knows with the disk and refreshes the ones that changed.
- The filesystem watcher debounces file events at 200 ms, so a file added outside weaver is picked up shortly after it appears.
- The verbose log is capped at 10 MB: past that, the older half is dropped. Its permissions are `0o600`.

→ Internals: [docs/internals/daemon.md](../internals/daemon.md), [docs/internals/watcher.md](../internals/watcher.md)
