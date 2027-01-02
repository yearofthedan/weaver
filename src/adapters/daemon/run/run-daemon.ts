import * as os from 'node:os';
import type { FileSystem } from '../../../ports/filesystem.js';
import { TS_EXTENSIONS } from '../../../utils/extensions.js';
import { walkFiles } from '../../../utils/file-walk.js';
import { afterHandledRequest } from '../budget/after-handled-request.js';
import { budgetBytes } from '../budget/budget-bytes.js';
import { createBudgetPass } from '../budget/budget-pass.js';
import { daemonSelfWrites } from '../freshness/daemon-self-writes.js';
import type { EngineFactory } from '../freshness/engine-factory.js';
import { engineProvider } from '../freshness/engine-provider.js';
import { buildWatcherCallbacks } from '../freshness/watcher-callbacks.js';
import type { WatcherCallbacks } from '../freshness/watcher.js';
import { startWatcher } from '../freshness/watcher.js';
import { readBuildId } from '../lifecycle/build-id.js';
import { buildLogEntry } from '../lifecycle/build-log-entry.js';
import { startExitWatch } from '../lifecycle/exit-watch.js';
import { startIdleTimer } from '../lifecycle/idle-eviction.js';
import type { DaemonHost } from '../lifecycle/lifecycle.js';
import { runLifecycle } from '../lifecycle/lifecycle.js';
import type { DaemonLogger } from '../lifecycle/logger.js';
import { createLogger } from '../lifecycle/logger.js';
import { daemonFiles } from '../lifecycle/paths.js';
import { removeDaemonFiles } from '../lifecycle/remove-daemon-files.js';
import { validateWorkspace } from '../lifecycle/validate-workspace.js';
import { createWorkspaceRootCheck } from '../lifecycle/workspace-root-check.js';
import { createRequestQueue } from '../server/request-queue.js';
import type { Reply } from '../server/request-server.js';
import { createRequestServer } from '../server/request-server.js';
import { handleSocketRequest } from '../server/socket-request.js';

interface DaemonOpts {
  workspace: string;
  fs: FileSystem;
  createEngine: EngineFactory;
  budgetBytes?: number;
  idleExit?: Timing;
  idleCheckStop?: Timing;
  verbose?: boolean;
}

interface Timing {
  timeoutMs: number;
  intervalMs: number;
}

const RUNNING_BUILD_ID = readBuildId();

const processHost: DaemonHost = {
  onSignal: (signal, handler) => process.on(signal, handler),
  exit: (code) => process.exit(code),
};

function logSocketError(logger: DaemonLogger | null, err: Error): void {
  if (!logger) return;
  const code = (err as NodeJS.ErrnoException).code ?? 'UNKNOWN';
  logger.log({
    ts: new Date().toISOString(),
    method: 'socket.error',
    durationMs: 0,
    status: 'error',
    error: code,
    message: err.message,
  });
}

function daemonWatcherCallbacks(): WatcherCallbacks {
  return buildWatcherCallbacks({
    shouldSuppress: daemonSelfWrites.shouldSuppress,
    takeChange: daemonSelfWrites.diskStamps.takeChange,
    recordStamp: daemonSelfWrites.diskStamps.record,
    invalidateFile: engineProvider.invalidateFile,
    invalidateAll: engineProvider.invalidateAll,
  });
}

function recordWorkspaceStamps(workspace: string): void {
  for (const file of walkFiles(workspace, [...TS_EXTENSIONS])) {
    daemonSelfWrites.diskStamps.record(file);
  }
}

function prepareDaemonWorkspace(opts: DaemonOpts): {
  absWorkspace: string;
  sockPath: string;
  pidPath: string;
  logger: DaemonLogger | null;
} {
  const { workspace, fs, verbose } = opts;
  const wsResult = validateWorkspace(workspace, fs);
  if (!wsResult.ok) {
    process.stdout.write(
      `${JSON.stringify({ status: 'error', error: 'VALIDATION_ERROR', message: wsResult.error })}\n`,
    );
    process.exit(1);
  }
  const absWorkspace = wsResult.workspace;

  const { dir, socket: sockPath, lockfile: pidPath } = daemonFiles(absWorkspace);
  fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const logger = verbose ? createLogger(absWorkspace) : null;

  removeDaemonFiles(absWorkspace, fs);

  return { absWorkspace, sockPath, pidPath, logger };
}

export async function runDaemon(opts: DaemonOpts): Promise<void> {
  engineProvider.useFactory(opts.createEngine);
  const { absWorkspace, sockPath, pidPath, logger } = prepareDaemonWorkspace(opts);
  recordWorkspaceStamps(absWorkspace);

  const startBudgetPass = createBudgetPass({
    cacheDir: daemonFiles(absWorkspace).dir,
    budgetBytes:
      opts.budgetBytes ??
      budgetBytes({
        totalMemBytes: os.totalmem(),
        constrainedBytes: process.constrainedMemory(),
      }),
    fs: opts.fs,
    selfPid: process.pid,
    usedAt: () => lifecycle.usedAt(),
  });

  const idleTimer = startIdleTimer({
    now: Date.now,
    evict: engineProvider.stopCheck,
    ...opts.idleCheckStop,
  });
  const queue = createRequestQueue(
    (socket: Reply, line: string) =>
      handleSocketRequest(socket, line, {
        workspace: absWorkspace,
        buildId: RUNNING_BUILD_ID,
        onActivity: idleTimer.reset,
        retire: (requested) => lifecycle.retireIfNotUsedSince(requested),
        onHandled: (method, durationMs, response, parsed) => {
          afterHandledRequest({
            parsed,
            method,
            markUsed: () => lifecycle.markUsed(),
            startPass: startBudgetPass,
          });
          if (method !== 'ping') logger?.log(buildLogEntry(method, durationMs, response));
        },
      }),
    (err) => logSocketError(logger, err),
  );

  const exitWatch = startExitWatch({
    now: Date.now,
    isBusy: queue.isBusy,
    isWorkspaceGone: createWorkspaceRootCheck(absWorkspace),
    isLockfileOurs: () => lifecycle.isLockfileOurs(),
    exit: () => lifecycle.shutdown(),
    retire: () => lifecycle.retire(),
    ...opts.idleExit,
  });

  const lifecycle = await runLifecycle({
    sockPath,
    pidPath,
    pid: process.pid,
    fs: opts.fs,
    host: processHost,
    isBusy: queue.isBusy,
    onShutdown: () => {
      idleTimer.stop();
      exitWatch.stop();
    },
    startServer: () =>
      createRequestServer({
        enqueue: (socket, line) => {
          exitWatch.markActive();
          queue.enqueue(socket, line);
        },
        onConnection: exitWatch.markActive,
        logError: (err) => logSocketError(logger, err),
      }),
    startWatcher: () => startWatcher(absWorkspace, TS_EXTENSIONS, daemonWatcherCallbacks()),
    signalReady: () => {
      process.stderr.write(`${JSON.stringify({ status: 'ready', workspace: absWorkspace })}\n`);
    },
    logger: logger ?? undefined,
  });
}
