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
  markUsed: () => void;
  usedAt: () => number;
}

const DRAIN_CHECK_MS = 10;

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

  const startedAt = Date.now();
  let usedAt = startedAt;
  let server: DaemonServer | undefined;
  let watcher: DaemonWatcher | undefined;
  let retired = false;

  function isLockfileOurs(): boolean {
    return readLockfileAt(pidPath, fs)?.pid === pid;
  }

  function writeLockfile(at: number): void {
    const tmpPath = `${pidPath}.${pid}.tmp`;
    fs.writeFile(tmpPath, JSON.stringify({ pid, startedAt, usedAt: at }));
    fs.rename(tmpPath, pidPath);
  }

  function removeFiles(): void {
    logger?.cleanup();
    for (const path of [sockPath, pidPath]) {
      try {
        fs.unlink(path);
      } catch {}
    }
  }

  function releaseFiles(): void {
    server?.close();
    removeFiles();
  }

  function shutdown(): void {
    void watcher?.stop();
    if (isLockfileOurs()) releaseFiles();
    onShutdown?.();
    host.exit(0);
  }

  function exitWhenDrained(): void {
    if ((server?.openConnections() ?? 0) === 0 && !isBusy()) {
      host.exit(0);
      return;
    }
    setTimeout(exitWhenDrained, DRAIN_CHECK_MS);
  }

  function retire(): void {
    if (retired) return;
    retired = true;
    if (isLockfileOurs()) removeFiles();
    void watcher?.stop();
    onShutdown?.();
    exitWhenDrained();
  }

  function markUsed(): void {
    if (!isLockfileOurs()) return;
    const at = Date.now();
    try {
      writeLockfile(at);
    } catch {
      return;
    }
    usedAt = at;
  }

  host.onSignal('SIGTERM', shutdown);
  host.onSignal('SIGINT', shutdown);

  writeLockfile(startedAt);

  server = startServer();
  server.listen(sockPath);

  watcher = startWatcher();

  signalReady();

  return { shutdown, retire, markUsed, usedAt: () => usedAt };
}
