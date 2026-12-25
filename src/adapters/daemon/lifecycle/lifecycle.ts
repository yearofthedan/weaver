import type { FileSystem } from "../../../ports/filesystem.js";
import { readLockfileAt } from "./read-lockfile-at.js";

export interface DaemonHost {
  onSignal(signal: "SIGTERM" | "SIGINT", handler: () => void): void;
  exit(code: number): void;
}

export interface DaemonServer {
  listen(path: string): void;
  close(): void;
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
  logger?: { cleanup(): void };
  onShutdown?: () => void;
}

export async function runLifecycle(opts: DaemonLifecycleOpts): Promise<() => void> {
  const {
    sockPath,
    pidPath,
    pid,
    fs,
    host,
    startServer,
    startWatcher,
    signalReady,
    logger,
    onShutdown,
  } = opts;

  let server: DaemonServer | undefined;
  let watcher: DaemonWatcher | undefined;

  function releaseFiles(): void {
    server?.close();
    logger?.cleanup();
    for (const path of [sockPath, pidPath]) {
      try {
        fs.unlink(path);
      } catch {}
    }
  }

  function shutdown(): void {
    void watcher?.stop();
    if (readLockfileAt(pidPath, fs)?.pid === pid) releaseFiles();
    onShutdown?.();
    host.exit(0);
  }

  host.onSignal("SIGTERM", shutdown);
  host.onSignal("SIGINT", shutdown);

  fs.writeFile(pidPath, JSON.stringify({ pid, startedAt: Date.now() }));

  server = startServer();
  server.listen(sockPath);

  watcher = startWatcher();

  signalReady();

  return shutdown;
}
