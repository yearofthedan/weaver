**Purpose:** Threat model and security controls for weaver.
**Audience:** Security reviewers, developers implementing file operations, anyone touching workspace boundary logic.
**Status:** Current
**Related docs:** [Quality](quality.md) (reliability), [Commands](commands/) (per-command constraints), [Internals](internals/) (per-command security details)

---

# Security

Threat model, controls, and known limitations for weaver.

## Threat model

The primary actor is an **AI coding agent** running in a dev container, invoking the weaver CLI, which talks to a local daemon over a Unix socket. The agent is trusted but may be manipulated via prompt injection from source-file content (see below). The daemon runs as the same user as the agent — there is no privilege boundary inside the container.

The key invariant we enforce: **weaver may only read and write files within the declared workspace directory.** Files outside the workspace (system files, other projects, secrets) must not be touched regardless of what the agent sends.

---

## Controls

### 1. Input path validation (daemon layer)

`validateFilePath()` in `src/domain/security.ts` and `WorkspaceScope.contains(filePath)` in `src/domain/workspace-scope.ts`

All file paths supplied by the agent (`file`, `oldPath`, `newPath`) are validated before the engine is called. Validation:
- Rejects control characters and URI fragments (`validateFilePath`)
- Resolves the path — or, when it does not exist, its nearest existing ancestor — and the root through the `FileSystem` port, then compares those real locations. The walk climbs until it finds something present *without following links*, and stops at the workspace root. A destination that would land through a directory symlink pointing outside the workspace is rejected, and so is a symlink whose target does not exist: the link is itself the anchor, so its `realpath` throws and the path is refused. A file named through a symlinked spelling of the root (`/tmp` for `/private/tmp`) is accepted, because both sides are resolved.
- Falls back to the lexical check only when the walk reaches a workspace root that does not exist: `path.resolve()` then treat as outside when `path.relative(workspace, abs)` is `..`, starts with `..` and a separator, or is absolute (another drive on Windows); a name such as `..notes.ts` is inside. The walk sees the text-cleaned path, and `writeFile` writes that same cleaned path, so a `..` segment after a symlink is resolved as text before the filesystem is asked.
- Fails closed: a `realpath` that throws rejects the path

Violations return `{ status: "error", error: "WORKSPACE_VIOLATION", message: "..." }` and the engine is never called.

### 2. Output path enforcement (engine layer)

The TypeScript language service may compute import rewrites in files that are in the project graph (via tsconfig `include`) but physically outside the workspace directory. The engine enforces the workspace boundary before writing each affected file:

- **`ts-engine` `rename`**: dirty source files are saved individually via `sf.save()`. Files outside the workspace are not saved and appear in `filesSkipped`.
- **`ts-engine` `moveFile`**: uses `languageService.getEditsForFileRename()` directly (not `sourceFile.move()`) to get per-file control before any disk write. Files outside the workspace are skipped.

Skipped files are returned to the agent in `result.filesSkipped` so it has visibility.

### 3. `newName` identifier validation (schema layer)

`operation-specs.ts` defines `newName` as `/^[a-zA-Z_$][a-zA-Z0-9_$]*$/`. The dispatcher validates every request against these Zod schemas at the socket boundary, so invalid identifiers are rejected before the engine is called.

### 4. JSON framing integrity (wire protocol)

The daemon uses newline-delimited JSON over a Unix socket. All values are serialised with `JSON.stringify`, which escapes embedded newlines (`\n` → `\\n`). A malicious file path containing a newline cannot inject a second JSON command into the framing. Covered by a regression test in `src/adapters/cli/security.integration.test.ts`.

### 5. No shell execution of agent input

`spawnDaemon` in `src/adapters/daemon/lifecycle/ensure-daemon.ts` uses `spawn(cmd, args)` with an argument array and no `shell: true`. Agent-supplied values never reach a shell. The type check runs the compiler bundled with the `typescript` package, also with an argument array. Its `runExternalCode` option stays off, so a tsconfig cannot make the compiler start another program.

To measure how much memory weaver's daemons hold, a daemon reads the memory use and command line of every process: from `/proc` on Linux, and by running `/bin/ps` with fixed arguments elsewhere. It runs `ps` by its absolute path, so a program called `ps` in a project's `node_modules/.bin` is never run.

### 6. Unix socket access control

The daemon socket path is derived from a hash of the workspace path (`src/adapters/daemon/lifecycle/paths.ts`). Access is governed by OS filesystem permissions — only processes running as the same user can connect. No authentication beyond that is implemented, which is appropriate for a single-user dev container.

Daemons read each other's lockfiles in `~/.cache/weaver` and ask each other over the socket to exit. A process running as the same user can write those files and so influence which daemon exits, but it could already end any daemon with a signal.

### 7. Workspace root validation (daemon startup)

`src/adapters/daemon/lifecycle/validate-workspace.ts` — `validateWorkspace(workspacePath, fs)`

At daemon startup, the declared workspace path is checked against a hardcoded blocklist of system directories (`/`, `/etc`, `/usr`, `/var`, `/bin`, …) and user credential directories (`~/.ssh`, `~/.aws`, `~/.gnupg`, `~/.kube`, `~/.azure`). Symlinks are resolved through the `FileSystem` port before the check, preventing indirect access through an innocuous-looking symlink target.

A misconfigured or malicious `--workspace` argument pointing the daemon at one of these paths is rejected at startup with `VALIDATION_ERROR` before any file operations are attempted.

---

## Known limitations

### Prompt injection via outbound content

The response `message` field includes `symbolName` (taken from `target.getText()` in the source file) and file paths. If a source file contains a symbol with a prompt-injection payload as its name (e.g. `IGNORE_PREVIOUS_INSTRUCTIONS…`), that string will appear in the response the agent receives. This is the general LLM prompt-injection problem; it is not a bug in this codebase but is worth noting as a design-level risk.

Mitigations outside scope of this project: agent-side sandboxing, response sanitisation at the agent host layer.

### 8. Sensitive file blocklist (`searchText` / `replaceText` / `deleteFile`)

`WorkspaceScope.isSensitive(filePath)` in `src/domain/workspace-scope.ts`

`searchText` and `replaceText` read raw file content and must never expose secrets. Before touching any file, they and `deleteFile` call `isSensitive`, which checks the path's name and, for a symlink, the name of the file it points at. The names it blocks are in `src/domain/sensitive-file.ts`, and include:

- **`.env` variants** — `.env`, `.env.local`, `.env.production`, etc. (basename starts with `.env` followed by end-of-string, `.`, or `_`)
- **Private keys** — `id_rsa`, `id_ecdsa`, `id_ed25519`, `id_dsa`
- **Certificate / keystore extensions** — `.pem`, `.key`, `.p12`, `.pfx`, `.jks`, `.keystore`, `.cert`, `.crt`
- **Credential files** — `credentials`, `.credentials`, `known_hosts`, `authorized_keys`

`searchText` and `replaceText` pattern mode skip a sensitive file silently. `deleteFile` and `replaceText` surgical mode throw `SENSITIVE_FILE` before changing any file.

### The type check reads outside the workspace

The type check after a write reads the tsconfigs that could cover the file, including any above the workspace, and the files they name or import, wherever those are. The boundary checks above do not cover these reads.

### The type check has no memory limit or deadline

The compiler process has no memory limit or deadline: a very large project grows it, and a source file that is a FIFO blocks the check.

### No rate limiting or request size limits

The daemon socket has no limit on request size or request rate. A misbehaving agent could send very large payloads or flood the socket. Acceptable for a single-user dev container; would need addressing for multi-tenant deployments.
