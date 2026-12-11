import * as net from "node:net";
import { z } from "zod";
import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TS_EXTENSIONS } from "../utils/extensions.js";
import { readBuildId } from "./build-id.js";
import type { DispatchResponse } from "./dispatcher.js";
import { dispatchRequest } from "./dispatcher.js";
import { evictAllDiagnosticParses, invalidateAll, invalidateFile } from "./engine-provider.js";
import { startIdleTimer } from "./idle-eviction.js";
import type { DaemonHost } from "./lifecycle.js";
import { runLifecycle } from "./lifecycle.js";
import type { DaemonLogger, LogEntry } from "./logger.js";
import { createLogger } from "./logger.js";
import { daemonFiles } from "./paths.js";
import { shouldSuppressSelfWrite } from "./self-write-state.js";
import { serialiseResponse } from "./serialise-response.js";
import { validateWorkspace } from "./validate-workspace.js";
import type { WatcherCallbacks } from "./watcher.js";
import { startWatcher } from "./watcher.js";

/**
 * Identity of the build this process is running, captured at module load
 * rather than read per request.
 *
 * A rebuild replaces the entry file on disk while this process keeps serving
 * the code it already loaded, so reading the mtime per ping would report the
 * daemon as current at exactly the moment it went stale.
 */
const RUNNING_BUILD_ID = readBuildId();

/**
 * Filesystem reads go through the injected `FileSystem` port so the daemon
 * control-plane is testable in memory. Callers that legitimately touch real
 * disk rely on this production default.
 */
const defaultFs = new NodeFileSystem();

function readLockfile(
  workspaceRoot: string,
  fs: FileSystem = defaultFs,
): { pid: number; startedAt: number } | null {
  try {
    const raw = fs.readFile(daemonFiles(workspaceRoot).lockfile);
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as Record<string, unknown>).pid === "number" &&
      typeof (parsed as Record<string, unknown>).startedAt === "number"
    ) {
      return parsed as { pid: number; startedAt: number };
    }
    return null;
  } catch {
    return null;
  }
}

export function isDaemonAlive(workspaceRoot: string, fs: FileSystem = defaultFs): boolean {
  const lock = readLockfile(workspaceRoot, fs);
  if (lock === null) return false;
  try {
    process.kill(lock.pid, 0); // throws if process doesn't exist
  } catch {
    return false;
  }
  // A running daemon always has a socket file. If the socket is gone but the
  // PID is alive, it's likely a recycled PID from a crashed daemon.
  return fs.exists(daemonFiles(workspaceRoot).socket);
}

export function removeDaemonFiles(workspaceRoot: string, fs: FileSystem = defaultFs): void {
  const { socket, lockfile } = daemonFiles(workspaceRoot);
  for (const p of [socket, lockfile]) {
    try {
      fs.unlink(p);
    } catch {
      // already gone
    }
  }
}

/**
 * Send SIGTERM to the daemon for this workspace, wait up to `timeoutMs` for
 * it to stop, then remove any leftover socket/lockfile. Safe to call when no
 * daemon is running — it's a no-op in that case.
 */
export async function stopDaemon(
  workspaceRoot: string,
  opts: { timeoutMs?: number; fs?: FileSystem } = {},
): Promise<void> {
  const { timeoutMs = 5_000, fs = defaultFs } = opts;
  const lock = readLockfile(workspaceRoot, fs);
  if (lock === null) return;
  try {
    process.kill(lock.pid, "SIGTERM");
  } catch {
    // already gone
  }
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isDaemonAlive(workspaceRoot, fs)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  removeDaemonFiles(workspaceRoot, fs);
}

export async function runStop(opts: { workspace: string }): Promise<void> {
  const wsResult = validateWorkspace(opts.workspace, new NodeFileSystem());
  if (!wsResult.ok) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "VALIDATION_ERROR", message: wsResult.error })}\n`,
    );
    process.exit(1);
  }
  const absWorkspace = wsResult.workspace;

  if (!isDaemonAlive(absWorkspace)) {
    process.stdout.write(
      `${JSON.stringify({ status: "success", stopped: false, message: "No daemon running for this workspace" })}\n`,
    );
    return;
  }

  const lock = readLockfile(absWorkspace);
  if (lock === null) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "ENGINE_ERROR", message: "Could not read lockfile" })}\n`,
    );
    process.exit(1);
  }
  process.kill(lock.pid, "SIGTERM");

  // Wait for daemon to stop; it removes its own files on SIGTERM
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (!isDaemonAlive(absWorkspace)) break;
    await new Promise((r) => setTimeout(r, 50));
  }

  // Defensive cleanup in case the daemon didn't remove files before exiting
  removeDaemonFiles(absWorkspace);

  if (isDaemonAlive(absWorkspace)) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "ENGINE_ERROR", message: "Daemon did not stop within the timeout" })}\n`,
    );
    process.exit(1);
  }

  process.stdout.write(`${JSON.stringify({ status: "success", stopped: true })}\n`);
}

/**
 * Wraps the registry's invalidation callbacks so a watcher event first
 * checks whether it's the daemon's own write — recorded by the self-write
 * ledger when the operation made it — before dropping any compiler state.
 * An external edit still invalidates; only the daemon's own writes are
 * skipped.
 */
export function buildWatcherCallbacks(deps: {
  shouldSuppress: (filePath: string) => boolean;
  invalidateFile: (filePath: string) => void;
  invalidateAll: () => void;
}): WatcherCallbacks {
  return {
    onFileChanged: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateFile(filePath);
    },
    onFileAdded: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateAll();
    },
    onFileRemoved: (filePath) => {
      if (deps.shouldSuppress(filePath)) return;
      deps.invalidateAll();
    },
  };
}

function resolveVerbose(opts: { verbose?: boolean }): boolean {
  if (opts.verbose !== undefined) return opts.verbose;
  return process.env.WEAVER_VERBOSE === "1";
}

function logSocketError(logger: DaemonLogger | null, err: Error): void {
  if (!logger) return;
  const code = (err as NodeJS.ErrnoException).code ?? "UNKNOWN";
  logger.log({
    ts: new Date().toISOString(),
    method: "socket.error",
    durationMs: 0,
    status: "error",
    error: code,
    message: err.message,
  });
}

function createRequestQueue(
  absWorkspace: string,
  logger: DaemonLogger | null,
  resetIdle: () => void,
): (socket: net.Socket, line: string) => void {
  let queue: Promise<void> = Promise.resolve();
  return (socket, line) => {
    queue = queue.then(() => handleSocketRequest(socket, line, absWorkspace, logger, resetIdle));
  };
}

function createRequestServer(
  enqueue: (socket: net.Socket, line: string) => void,
  logError: (err: Error) => void,
): net.Server {
  return net.createServer((socket) => {
    let buf = "";
    socket.on("data", (chunk: Buffer) => {
      buf += chunk.toString();
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (line.trim()) enqueue(socket, line.trim());
      }
    });
    socket.on("error", (err) => logError(err));
  });
}

function daemonWatcherCallbacks(): WatcherCallbacks {
  return buildWatcherCallbacks({
    shouldSuppress: shouldSuppressSelfWrite,
    invalidateFile,
    invalidateAll,
  });
}

function prepareDaemonWorkspace(opts: { workspace: string; verbose?: boolean }): {
  absWorkspace: string;
  sockPath: string;
  pidPath: string;
  logger: DaemonLogger | null;
} {
  const wsResult = validateWorkspace(opts.workspace, new NodeFileSystem());
  if (!wsResult.ok) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "VALIDATION_ERROR", message: wsResult.error })}\n`,
    );
    process.exit(1);
  }
  const absWorkspace = wsResult.workspace;
  const verbose = resolveVerbose(opts);

  const { dir, socket: sockPath, lockfile: pidPath } = daemonFiles(absWorkspace);
  defaultFs.mkdir(dir, { recursive: true });
  const logger = verbose ? createLogger(absWorkspace) : null;

  removeDaemonFiles(absWorkspace);

  return { absWorkspace, sockPath, pidPath, logger };
}

export async function runDaemon(opts: { workspace: string; verbose?: boolean }): Promise<void> {
  const { absWorkspace, sockPath, pidPath, logger } = prepareDaemonWorkspace(opts);

  const nodeFs = new NodeFileSystem();
  const host: DaemonHost = {
    onSignal: (signal, handler) => process.on(signal, handler),
    exit: (code) => process.exit(code),
  };

  const idleTimer = startIdleTimer({
    now: Date.now,
    evict: evictAllDiagnosticParses,
  });
  const enqueue = createRequestQueue(absWorkspace, logger, idleTimer.reset);

  await runLifecycle({
    sockPath,
    pidPath,
    pid: process.pid,
    fs: nodeFs,
    host,
    onShutdown: () => {
      idleTimer.stop();
    },
    startServer: () => createRequestServer(enqueue, (err) => logSocketError(logger, err)),
    startWatcher: () => startWatcher(absWorkspace, TS_EXTENSIONS, daemonWatcherCallbacks()),
    signalReady: () => {
      process.stderr.write(`${JSON.stringify({ status: "ready", workspace: absWorkspace })}\n`);
    },
    logger: logger ?? undefined,
  });
}

const RequestEnvelopeSchema = z.object({
  method: z.string().min(1, "method is required"),
  params: z.record(z.string(), z.unknown()).default({}),
});

/** Write operations that return a filesModified count in their response. */
const WRITE_METHODS = new Set([
  "rename",
  "moveFile",
  "moveDirectory",
  "moveSymbol",
  "extractFunction",
  "deleteFile",
  "replaceText",
]);

/** Parse a socket line as JSON, isolating the one throw source in the request path. */
function parseLine(line: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(line) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}

async function handleSocketRequest(
  socket: net.Socket,
  line: string,
  workspace: string,
  logger: DaemonLogger | null,
  onActivity: () => void,
): Promise<void> {
  const start = Date.now();
  let method = "unknown";
  let response: DispatchResponse | { status: "success"; buildId: number };

  const parsed = parseLine(line);
  if (!parsed.ok) {
    response = { status: "error", error: "PARSE_ERROR", message: parsed.message };
  } else {
    const envelope = RequestEnvelopeSchema.safeParse(parsed.value);
    if (!envelope.success) {
      const message = envelope.error.issues.map((i) => i.message).join("; ");
      response = { status: "error", error: "PARSE_ERROR", message };
    } else {
      method = envelope.data.method;
      response =
        method === "ping"
          ? { status: "success", buildId: RUNNING_BUILD_ID }
          : await dispatchRequest(envelope.data, workspace, onActivity);
    }
  }

  socket.write(serialiseResponse(response));

  if (logger && method !== "ping") {
    logger.log(buildLogEntry(method, Date.now() - start, response));
  }
}

function buildLogEntry(
  method: string,
  durationMs: number,
  response: DispatchResponse | { status: "success"; buildId: number },
): LogEntry {
  const res = response as Record<string, unknown>;
  const status =
    typeof res.status === "string" ? (res.status as "success" | "warn" | "error") : "error";
  const entry: LogEntry = {
    ts: new Date().toISOString(),
    method,
    durationMs,
    status,
  };

  if (status === "error") {
    if (typeof res.error === "string") entry.error = res.error;
    if (typeof res.message === "string") entry.message = res.message;
    if (typeof res.stack === "string") entry.stack = res.stack;
  }

  if (status !== "error" && WRITE_METHODS.has(method)) {
    const modified = res.filesModified;
    if (Array.isArray(modified)) {
      entry.filesModified = modified.length;
    } else if (typeof modified === "number") {
      entry.filesModified = modified;
    }
  }

  return entry;
}
