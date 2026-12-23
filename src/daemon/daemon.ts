import type * as net from "node:net";
import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TS_EXTENSIONS } from "../utils/extensions.js";
import { readBuildId } from "./build-id.js";
import { buildLogEntry } from "./build-log-entry.js";
import { evictAllDiagnosticParses, invalidateAll, invalidateFile } from "./engine-provider.js";
import { startIdleTimer } from "./idle-eviction.js";
import type { DaemonHost } from "./lifecycle.js";
import { runLifecycle } from "./lifecycle.js";
import type { DaemonLogger } from "./logger.js";
import { createLogger } from "./logger.js";
import { daemonFiles } from "./paths.js";
import { createRequestQueue } from "./request-queue.js";
import { createRequestServer } from "./request-server.js";
import { shouldSuppressSelfWrite } from "./self-write-state.js";
import { handleSocketRequest } from "./socket-request.js";
import { validateWorkspace } from "./validate-workspace.js";
import type { WatcherCallbacks } from "./watcher.js";
import { startWatcher } from "./watcher.js";
import { buildWatcherCallbacks } from "./watcher-callbacks.js";

const RUNNING_BUILD_ID = readBuildId();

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
    process.kill(lock.pid, 0);
  } catch {
    return false;
  }
  return fs.exists(daemonFiles(workspaceRoot).socket);
}

export function removeDaemonFiles(workspaceRoot: string, fs: FileSystem = defaultFs): void {
  const { socket, lockfile } = daemonFiles(workspaceRoot);
  for (const p of [socket, lockfile]) {
    try {
      fs.unlink(p);
    } catch {}
  }
}

export async function stopDaemon(
  workspaceRoot: string,
  opts: { timeoutMs?: number; fs?: FileSystem } = {},
): Promise<void> {
  const { timeoutMs = 5_000, fs = defaultFs } = opts;
  const lock = readLockfile(workspaceRoot, fs);
  if (lock === null) return;
  try {
    process.kill(lock.pid, "SIGTERM");
  } catch {}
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

  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (!isDaemonAlive(absWorkspace)) break;
    await new Promise((r) => setTimeout(r, 50));
  }

  removeDaemonFiles(absWorkspace);

  if (isDaemonAlive(absWorkspace)) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "ENGINE_ERROR", message: "Daemon did not stop within the timeout" })}\n`,
    );
    process.exit(1);
  }

  process.stdout.write(`${JSON.stringify({ status: "success", stopped: true })}\n`);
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
  const enqueue = createRequestQueue(
    (socket: net.Socket, line: string) =>
      handleSocketRequest(socket, line, {
        workspace: absWorkspace,
        buildId: RUNNING_BUILD_ID,
        onActivity: idleTimer.reset,
        onHandled: (method, durationMs, response) => {
          if (method !== "ping") logger?.log(buildLogEntry(method, durationMs, response));
        },
      }),
    (err) => logSocketError(logger, err),
  );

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
