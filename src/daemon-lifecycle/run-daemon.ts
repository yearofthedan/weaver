import type * as net from "node:net";
import {
  evictAllDiagnosticParses,
  invalidateAll,
  invalidateFile,
} from "../daemon/engine-provider.js";
import { createRequestQueue } from "../daemon/request-queue.js";
import { createRequestServer } from "../daemon/request-server.js";
import { shouldSuppressSelfWrite } from "../daemon/self-write-state.js";
import { handleSocketRequest } from "../daemon/socket-request.js";
import type { WatcherCallbacks } from "../daemon/watcher.js";
import { startWatcher } from "../daemon/watcher.js";
import { buildWatcherCallbacks } from "../daemon/watcher-callbacks.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { TS_EXTENSIONS } from "../utils/extensions.js";
import { readBuildId } from "./build-id.js";
import { buildLogEntry } from "./build-log-entry.js";
import { startExitWatch } from "./exit-watch.js";
import { startIdleTimer } from "./idle-eviction.js";
import type { DaemonHost } from "./lifecycle.js";
import { runLifecycle } from "./lifecycle.js";
import type { DaemonLogger } from "./logger.js";
import { createLogger } from "./logger.js";
import { daemonFiles } from "./paths.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";
import { validateWorkspace } from "./validate-workspace.js";
import { createWorkspaceRootCheck } from "./workspace-root-check.js";

const RUNNING_BUILD_ID = readBuildId();

const defaultFs = new NodeFileSystem();

const processHost: DaemonHost = {
  onSignal: (signal, handler) => process.on(signal, handler),
  exit: (code) => process.exit(code),
};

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
  defaultFs.mkdir(dir, { recursive: true, mode: 0o700 });
  const logger = verbose ? createLogger(absWorkspace) : null;

  removeDaemonFiles(absWorkspace);

  return { absWorkspace, sockPath, pidPath, logger };
}

export async function runDaemon(opts: { workspace: string; verbose?: boolean }): Promise<void> {
  const { absWorkspace, sockPath, pidPath, logger } = prepareDaemonWorkspace(opts);

  const nodeFs = new NodeFileSystem();
  const idleTimer = startIdleTimer({
    now: Date.now,
    evict: evictAllDiagnosticParses,
  });
  const queue = createRequestQueue(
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

  const exitWatch = startExitWatch({
    now: Date.now,
    isBusy: queue.isBusy,
    isWorkspaceGone: createWorkspaceRootCheck(absWorkspace),
    exit: () => shutdown(),
  });

  const shutdown = await runLifecycle({
    sockPath,
    pidPath,
    pid: process.pid,
    fs: nodeFs,
    host: processHost,
    onShutdown: () => {
      idleTimer.stop();
      exitWatch.stop();
    },
    startServer: () =>
      createRequestServer({
        enqueue: queue.enqueue,
        onConnection: exitWatch.connectionOpened,
        logError: (err) => logSocketError(logger, err),
      }),
    startWatcher: () => startWatcher(absWorkspace, TS_EXTENSIONS, daemonWatcherCallbacks()),
    signalReady: () => {
      process.stderr.write(`${JSON.stringify({ status: "ready", workspace: absWorkspace })}\n`);
    },
    logger: logger ?? undefined,
  });
}
