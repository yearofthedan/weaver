import type { FileSystem } from '../../../ports/filesystem.js';
import { readLockfileAt } from './read-lockfile-at.js';

export interface DaemonHost {
  onSignal(signal: 'SIGTERM' | 'SIGINT', handler: () => void): void;
  exit(code: number): void;
}

export interface DaemonServer {
  listen(path: string): void;
  close(): void;
  openConnections(): number;
  blockingConnections(): number;
}

export interface DaemonWatcher {
  stop(): Promise<void>;
}

export interface DaemonLifecycleOpts {
  sockPath: string;
  pidPath: string;
  pid: number;
  fs: FileSystem;
  host: DaemonHost;
  startServer: () => DaemonServer;
  startWatcher: () => DaemonWatcher;
  signalReady: () => void;
  isBusy: () => boolean;
  logger?: { cleanup(): void };
  onShutdown?: () => void;
}

export interface DaemonLifecycle {
  shutdown: () => void;
  retire: () => void;
  retireIfNotUsedSince: (requested: unknown) => boolean;
  isLockfileOurs: () => boolean;
  markUsed: () => void;
  usedAt: () => number;
}

const DRAIN_CHECK_MS = 10;

function createLockfile(pidPath: string, pid: number, fs: FileSystem) {
  const startedAt = Date.now();
  let usedAt = startedAt;

  function isOurs(): boolean {
    return readLockfileAt(pidPath, fs)?.pid === pid;
  }

  function write(at: number): void {
    const tmpPath = `${pidPath}.${pid}.tmp`;
    fs.writeFile(tmpPath, JSON.stringify({ pid, startedAt, usedAt: at }));
    fs.rename(tmpPath, pidPath);
  }

  function markUsed(): void {
    if (!isOurs()) return;
    const at = Date.now();
    try {
      write(at);
    } catch {
      return;
    }
    usedAt = at;
  }

  return { start: () => write(startedAt), isOurs, markUsed, usedAt: () => usedAt };
}

function unlinkEach(fs: FileSystem, paths: string[]): void {
  for (const path of paths) {
    try {
      fs.unlink(path);
    } catch {}
  }
}

function exitWhenDrained(opts: {
  openConnections: () => number;
  isBusy: () => boolean;
  exit: () => void;
}): void {
  if (opts.openConnections() === 0 && !opts.isBusy()) {
    opts.exit();
    return;
  }
  setTimeout(() => exitWhenDrained(opts), DRAIN_CHECK_MS);
}

export async function runLifecycle(opts: DaemonLifecycleOpts): Promise<DaemonLifecycle> {
  const {
    sockPath,
    pidPath,
    pid,
    fs,
    host,
    startServer,
    startWatcher,
    signalReady,
    isBusy,
    logger,
    onShutdown,
  } = opts;

  const lockfile = createLockfile(pidPath, pid, fs);
  let server: DaemonServer | undefined;
  let watcher: DaemonWatcher | undefined;
  let retired = false;

  function removeFiles(): void {
    logger?.cleanup();
    unlinkEach(fs, [sockPath, pidPath]);
  }

  function shutdown(): void {
    void watcher?.stop();
    if (lockfile.isOurs()) {
      server?.close();
      removeFiles();
    }
    onShutdown?.();
    host.exit(0);
  }

  host.onSignal('SIGTERM', shutdown);
  host.onSignal('SIGINT', shutdown);

  lockfile.start();

  const startedServer = startServer();
  server = startedServer;
  startedServer.listen(sockPath);

  const startedWatcher = startWatcher();
  watcher = startedWatcher;

  function retire(): void {
    if (retired) return;
    retired = true;
    if (lockfile.isOurs()) removeFiles();
    void startedWatcher.stop();
    onShutdown?.();
    exitWhenDrained({
      openConnections: () => startedServer.openConnections(),
      isBusy,
      exit: () => host.exit(0),
    });
  }

  function retireIfNotUsedSince(requested: unknown): boolean {
    if (requested !== lockfile.usedAt() || startedServer.blockingConnections() > 0) return false;
    retire();
    return true;
  }

  signalReady();

  return {
    shutdown,
    retire,
    retireIfNotUsedSince,
    isLockfileOurs: lockfile.isOurs,
    markUsed: lockfile.markUsed,
    usedAt: lockfile.usedAt,
  };
}
