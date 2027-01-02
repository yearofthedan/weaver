# daemon

Start the long-lived engine host for a workspace. It watches for file changes, accepts connections from the operation commands over a Unix socket, and loads the project into memory on the first request that needs it.

## When to use

- Starting the daemon before an agent session, so the first call does not wait for the process to start. The project still loads on that call.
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

The daemon does not log to stdout. It runs until one of these happens:

- it receives SIGTERM or SIGINT;
- 30 minutes pass with no new connection or request;
- the workspace directory is deleted or moved;
- another daemon has taken over the workspace;
- weaver's daemons together hold more than a quarter of the machine's memory, or of the container's limit when that is smaller, and this one has been unused for longest.

A signal or a deleted workspace can end it in the middle of a request. The other exits wait for a running request to finish. The idle time, the workspace and the takeover are checked once a minute, so each of those exits can come up to a minute late.

After 5 minutes with no operation, the daemon also stops its type-check process. The next type check starts it again.

## Examples

Start a daemon before a session:

```bash
weaver daemon --workspace .
```

Stop it later:

```bash
weaver stop --workspace .
```

## Behavior

- One daemon per workspace (keyed by socket path derived from the workspace root).
- When your active workspaces need more than the memory limit above, some calls are slower because they have to start a daemon again.
- The daemon processes one request at a time (promise-chain mutex). Concurrent socket connections queue.
- Before each request, the daemon compares the source files it knows with the disk and refreshes the ones that changed.
- A file added outside weaver is picked up by the filesystem watcher, about 200 ms after it appears.
- The verbose log is capped at 10 MB: past that, the older half is dropped. Its permissions are `0o600`.
- A clean exit deletes the verbose log. After a crash it stays until the next verbose daemon for that workspace empties it. When weaver itself has been rebuilt, the next operation command replaces the running daemon, and the new one logs only if that command has `--verbose`.
- weaver does not restart a crashed daemon. The next operation command starts a new one.

→ Internals: [docs/internals/watcher.md](../internals/watcher.md)
