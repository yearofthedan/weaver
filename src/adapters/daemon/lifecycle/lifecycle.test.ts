import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import type { DaemonHost, DaemonServer, DaemonWatcher } from './lifecycle.js';
import { runLifecycle } from './lifecycle.js';

function makeFakeHost(): DaemonHost & {
  capturedHandlers: Map<string, () => void>;
  exitCode: number | null;
} {
  const capturedHandlers = new Map<string, () => void>();
  return {
    capturedHandlers,
    exitCode: null,
    onSignal(signal, handler) {
      capturedHandlers.set(signal, handler);
    },
    exit(code) {
      (this as { exitCode: number | null }).exitCode = code;
    },
  };
}

function makeFakeServer(): DaemonServer & {
  listenedPath: string | null;
  closed: boolean;
  connections: number;
  blocking: number;
} {
  return {
    listenedPath: null,
    closed: false,
    connections: 0,
    blocking: 0,
    listen(p) {
      this.listenedPath = p;
    },
    close() {
      this.closed = true;
    },
    openConnections() {
      return this.connections;
    },
    blockingConnections() {
      return this.blocking;
    },
  };
}

function makeFakeWatcher(): DaemonWatcher & { stop: ReturnType<typeof vi.fn> } {
  return { stop: vi.fn().mockResolvedValue(undefined) };
}

const SOCK_PATH = '/workspace/.cache/daemon.sock';
const LOCK_PATH = '/workspace/.cache/daemon.pid';

type LifecycleOpts = Parameters<typeof runLifecycle>[0];

function makeOpts(
  overrides: Partial<LifecycleOpts> &
    Pick<LifecycleOpts, 'fs' | 'host' | 'startServer' | 'startWatcher' | 'signalReady'>,
): LifecycleOpts {
  return {
    sockPath: SOCK_PATH,
    pidPath: LOCK_PATH,
    pid: 12345,
    isBusy: () => false,
    ...overrides,
  };
}

describe('daemon lifecycle', () => {
  describe('startup ordering', () => {
    it('installs both signal handlers before the daemon becomes discoverable (lockfile, then server, watcher, ready)', async () => {
      const fs = new InMemoryFileSystem();
      const events: string[] = [];
      const origWrite = fs.writeFile.bind(fs);
      fs.writeFile = (p, c) => {
        events.push('lockfile');
        origWrite(p, c);
      };
      const host: DaemonHost = {
        onSignal: (signal) => {
          events.push(`signal:${signal}`);
        },
        exit: () => {},
      };

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => {
            events.push('server');
            return makeFakeServer();
          },
          startWatcher: () => {
            events.push('watcher');
            return makeFakeWatcher();
          },
          signalReady: () => {
            events.push('ready');
          },
        }),
      );

      expect(events).toEqual([
        'signal:SIGTERM',
        'signal:SIGINT',
        'lockfile',
        'server',
        'watcher',
        'ready',
      ]);
    });

    it('writes the lockfile with the given pid and a startedAt timestamp', async () => {
      const fs = new InMemoryFileSystem();

      await runLifecycle(
        makeOpts({
          fs,
          host: makeFakeHost(),
          pid: 99999,
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      const lock = JSON.parse(fs.readFile(LOCK_PATH)) as { pid: number; startedAt: number };
      expect(lock.pid).toBe(99999);
      expect(typeof lock.startedAt).toBe('number');
      expect(lock.startedAt).toBeGreaterThan(0);
    });

    it("passes the sock path to the server's listen method", async () => {
      const fs = new InMemoryFileSystem();
      const server = makeFakeServer();

      await runLifecycle(
        makeOpts({
          fs,
          host: makeFakeHost(),
          startServer: () => server,
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      expect(server.listenedPath).toBe(SOCK_PATH);
    });
  });

  describe('shutdown via SIGTERM', () => {
    it('removes the socket and lockfile and calls exit(0) after full startup', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => {
            const server = makeFakeServer();
            const origListen = server.listen.bind(server);
            server.listen = (p) => {
              fs.writeFile(p, '');
              origListen(p);
            };
            return server;
          },
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      expect(fs.exists(LOCK_PATH)).toBe(true);
      expect(fs.exists(SOCK_PATH)).toBe(true);

      const sigtermHandler = host.capturedHandlers.get('SIGTERM');
      expect(sigtermHandler).toBeDefined();
      sigtermHandler?.();
      await new Promise((r) => setTimeout(r, 0));

      expect(fs.exists(SOCK_PATH)).toBe(false);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(host.exitCode).toBe(0);
    });

    it('closes the server on SIGTERM', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();
      const server = makeFakeServer();

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => server,
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      host.capturedHandlers.get('SIGTERM')?.();
      await new Promise((r) => setTimeout(r, 0));

      expect(server.closed).toBe(true);
    });

    it('stops the watcher on SIGTERM', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();
      const watcher = makeFakeWatcher();

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => makeFakeServer(),
          startWatcher: () => watcher,
          signalReady: () => {},
        }),
      );

      host.capturedHandlers.get('SIGTERM')?.();
      await new Promise((r) => setTimeout(r, 0));

      expect(watcher.stop).toHaveBeenCalledOnce();
    });
  });

  describe('shutdown via SIGINT', () => {
    it('removes files and calls exit(0)', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => {
            const server = makeFakeServer();
            const origListen = server.listen.bind(server);
            server.listen = (p) => {
              fs.writeFile(p, '');
              origListen(p);
            };
            return server;
          },
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      expect(fs.exists(LOCK_PATH)).toBe(true);
      expect(fs.exists(SOCK_PATH)).toBe(true);

      host.capturedHandlers.get('SIGINT')?.();
      await new Promise((r) => setTimeout(r, 0));

      expect(fs.exists(SOCK_PATH)).toBe(false);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(host.exitCode).toBe(0);
    });
  });

  describe('early-stage shutdown (signal before server and watcher are attached)', () => {
    it('removes the lockfile and exits cleanly when the signal fires before the server starts', async () => {
      const fs = new InMemoryFileSystem();
      let exitCode: number | null = null;
      let capturedHandler: (() => void) | undefined;

      const host: DaemonHost = {
        onSignal(signal, handler) {
          if (signal === 'SIGTERM') capturedHandler = handler;
        },
        exit(code) {
          exitCode = code;
        },
      };

      let firedEarly = false;
      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => {
            if (!firedEarly) {
              firedEarly = true;
              capturedHandler?.();
            }
            return makeFakeServer();
          },
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      await new Promise((r) => setTimeout(r, 0));

      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(exitCode).toBe(0);
    });
  });

  describe('logger cleanup', () => {
    it('calls logger.cleanup() on shutdown when a logger is provided', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();
      const logger = { cleanup: vi.fn() };

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
          logger,
        }),
      );

      host.capturedHandlers.get('SIGTERM')?.();
      await new Promise((r) => setTimeout(r, 0));

      expect(logger.cleanup).toHaveBeenCalledOnce();
    });

    it('does not throw when no logger is provided', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();

      const lifecycle = await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
          logger: undefined,
        }),
      );

      expect(() => lifecycle.shutdown()).not.toThrow();
    });
  });

  describe('shutdown hook', () => {
    it('calls onShutdown on shutdown', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();
      const onShutdown = vi.fn();

      await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
          onShutdown,
        }),
      );

      host.capturedHandlers.get('SIGTERM')?.();

      expect(onShutdown).toHaveBeenCalledOnce();
    });
  });

  describe('retiring', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function startRetiring(
      fs: InMemoryFileSystem,
      overrides: Partial<LifecycleOpts> = {},
      host = makeFakeHost(),
    ) {
      const server = makeFakeServer();
      const watcher = makeFakeWatcher();
      const logger = { cleanup: vi.fn() };
      const onShutdown = vi.fn();
      const started = runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => server,
          startWatcher: () => watcher,
          signalReady: () => fs.writeFile(SOCK_PATH, ''),
          logger,
          onShutdown,
          ...overrides,
        }),
      );
      return { host, server, watcher, logger, onShutdown, started };
    }

    it('removes its files at once and keeps the server open while a connection is open', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, watcher, logger, onShutdown, started } = startRetiring(fs);
      const lifecycle = await started;
      server.connections = 1;

      lifecycle.retire();
      await vi.advanceTimersByTimeAsync(100);

      expect(fs.exists(SOCK_PATH)).toBe(false);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(logger.cleanup).toHaveBeenCalledOnce();
      expect(server.closed).toBe(false);
      expect(watcher.stop).toHaveBeenCalledOnce();
      expect(onShutdown).toHaveBeenCalledOnce();
      expect(host.exitCode).toBeNull();
    });

    it('exits once the last connection closes', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, started } = startRetiring(fs);
      const lifecycle = await started;
      server.connections = 1;
      lifecycle.retire();

      await vi.advanceTimersByTimeAsync(10);
      expect(host.exitCode).toBeNull();

      server.connections = 0;
      await vi.advanceTimersByTimeAsync(10);
      expect(host.exitCode).toBe(0);
    });

    it('waits for the queue as well as the connections', async () => {
      const fs = new InMemoryFileSystem();
      let busy = true;
      const { host, started } = startRetiring(fs, { isBusy: () => busy });
      const lifecycle = await started;
      lifecycle.retire();

      await vi.advanceTimersByTimeAsync(20);
      expect(host.exitCode).toBeNull();

      busy = false;
      await vi.advanceTimersByTimeAsync(10);
      expect(host.exitCode).toBe(0);
    });

    it('leaves the files of a daemon that has taken the lockfile over', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, logger, started } = startRetiring(fs);
      const lifecycle = await started;
      const otherLock = '{"pid":54321,"startedAt":1700000000000,"usedAt":7}';
      fs.writeFile(LOCK_PATH, otherLock);

      lifecycle.retire();
      await vi.advanceTimersByTimeAsync(10);

      expect(fs.readFile(LOCK_PATH)).toBe(otherLock);
      expect(fs.exists(SOCK_PATH)).toBe(true);
      expect(server.closed).toBe(false);
      expect(logger.cleanup).not.toHaveBeenCalled();
      expect(host.exitCode).toBe(0);
    });

    it('agrees when it is still the usedAt the caller read, with only the caller connected', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, started } = startRetiring(fs);
      const lifecycle = await started;
      server.connections = 1;
      server.blocking = 0;

      expect(lifecycle.retireIfNotUsedSince(lifecycle.usedAt())).toBe(true);
      await vi.advanceTimersByTimeAsync(10);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(host.exitCode).toBeNull();

      server.connections = 0;
      await vi.advanceTimersByTimeAsync(10);
      expect(host.exitCode).toBe(0);
    });

    it('agrees when another connection has only sent retire', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, started } = startRetiring(fs);
      const lifecycle = await started;
      server.connections = 2;
      server.blocking = 0;

      expect(lifecycle.retireIfNotUsedSince(lifecycle.usedAt())).toBe(true);
      await vi.advanceTimersByTimeAsync(10);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(host.exitCode).toBeNull();
    });

    it('declines when it has been used since the caller read usedAt', async () => {
      const fs = new InMemoryFileSystem();
      const { host, started } = startRetiring(fs);
      const lifecycle = await started;
      const readByCaller = lifecycle.usedAt();
      vi.setSystemTime(readByCaller + 1_000);
      lifecycle.markUsed();

      expect(lifecycle.retireIfNotUsedSince(readByCaller)).toBe(false);
      await vi.advanceTimersByTimeAsync(20);

      expect(fs.exists(LOCK_PATH)).toBe(true);
      expect(host.exitCode).toBeNull();
    });

    it('declines while another caller is connected', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, started } = startRetiring(fs);
      const lifecycle = await started;
      server.connections = 2;
      server.blocking = 1;

      expect(lifecycle.retireIfNotUsedSince(lifecycle.usedAt())).toBe(false);
      await vi.advanceTimersByTimeAsync(20);

      expect(fs.exists(LOCK_PATH)).toBe(true);
      expect(host.exitCode).toBeNull();
    });

    it('retires once however often it is asked', async () => {
      const fs = new InMemoryFileSystem();
      const exit = vi.fn();
      const host = { ...makeFakeHost(), exit };
      const { logger, started } = startRetiring(fs, {}, host);
      const lifecycle = await started;

      lifecycle.retire();
      lifecycle.retire();
      await vi.advanceTimersByTimeAsync(10);

      expect(logger.cleanup).toHaveBeenCalledOnce();
      expect(exit).toHaveBeenCalledExactlyOnceWith(0);
    });

    it('retires without an onShutdown callback', async () => {
      const fs = new InMemoryFileSystem();
      const host = makeFakeHost();
      const lifecycle = await runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );

      lifecycle.retire();
      await vi.advanceTimersByTimeAsync(10);

      expect(host.exitCode).toBe(0);
    });
  });

  describe('the lockfile usedAt', () => {
    function start(fs: InMemoryFileSystem) {
      return runLifecycle(
        makeOpts({
          fs,
          host: makeFakeHost(),
          startServer: () => makeFakeServer(),
          startWatcher: () => makeFakeWatcher(),
          signalReady: () => {},
        }),
      );
    }

    it('is written at startup, as the same instant as startedAt', async () => {
      const fs = new InMemoryFileSystem();

      await start(fs);

      const lock = JSON.parse(fs.readFile(LOCK_PATH)) as { startedAt: number; usedAt: number };
      expect(lock.usedAt).toBe(lock.startedAt);
    });

    it('moves when the daemon records a use', async () => {
      const fs = new InMemoryFileSystem();
      const lifecycle = await start(fs);
      const atStartup = lifecycle.usedAt();
      vi.useFakeTimers();
      vi.setSystemTime(atStartup + 5_000);

      lifecycle.markUsed();
      vi.useRealTimers();

      expect(lifecycle.usedAt()).toBe(atStartup + 5_000);
      expect(JSON.parse(fs.readFile(LOCK_PATH))).toMatchObject({ usedAt: atStartup + 5_000 });
    });

    it('is replaced by a rename of a temp file, never written in place', async () => {
      const fs = new InMemoryFileSystem();
      const lifecycle = await start(fs);
      const writePaths: string[] = [];
      const written = fs.writeFile.bind(fs);
      fs.writeFile = (p, c) => {
        writePaths.push(p);
        written(p, c);
      };
      const rename = vi.spyOn(fs, 'rename');

      lifecycle.markUsed();

      expect(writePaths).toEqual([`${LOCK_PATH}.12345.tmp`]);
      expect(rename).toHaveBeenCalledExactlyOnceWith(`${LOCK_PATH}.12345.tmp`, LOCK_PATH);
    });

    it('is left alone, in memory and on disk, when the lockfile names another daemon', async () => {
      const fs = new InMemoryFileSystem();
      const lifecycle = await start(fs);
      const atStartup = lifecycle.usedAt();
      const otherLock = '{"pid":54321,"startedAt":1700000000000,"usedAt":7}';
      fs.writeFile(LOCK_PATH, otherLock);

      lifecycle.markUsed();

      expect(fs.readFile(LOCK_PATH)).toBe(otherLock);
      expect(lifecycle.usedAt()).toBe(atStartup);
    });

    it('keeps the old value in memory when the write fails', async () => {
      const fs = new InMemoryFileSystem();
      const lifecycle = await start(fs);
      const atStartup = lifecycle.usedAt();
      const lockBefore = fs.readFile(LOCK_PATH);
      fs.writeFile = () => {
        throw new Error('ENOSPC: no space left on device');
      };
      vi.useFakeTimers();
      vi.setSystemTime(atStartup + 1_000);

      lifecycle.markUsed();
      vi.useRealTimers();

      expect(lifecycle.usedAt()).toBe(atStartup);
      expect(fs.readFile(LOCK_PATH)).toBe(lockBefore);
    });
  });

  describe('the returned shutdown', () => {
    function startWithSocket(fs: InMemoryFileSystem) {
      const host = makeFakeHost();
      const server = makeFakeServer();
      const watcher = makeFakeWatcher();
      const logger = { cleanup: vi.fn() };
      const onShutdown = vi.fn();
      const started = runLifecycle(
        makeOpts({
          fs,
          host,
          startServer: () => server,
          startWatcher: () => watcher,
          signalReady: () => fs.writeFile(SOCK_PATH, ''),
          logger,
          onShutdown,
        }),
      );
      return { host, server, watcher, logger, onShutdown, started };
    }

    it('stops the daemon the way a signal does', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, watcher, logger, onShutdown, started } = startWithSocket(fs);

      (await started).shutdown();

      expect(watcher.stop).toHaveBeenCalledOnce();
      expect(server.closed).toBe(true);
      expect(logger.cleanup).toHaveBeenCalledOnce();
      expect(onShutdown).toHaveBeenCalledOnce();
      expect(fs.exists(SOCK_PATH)).toBe(false);
      expect(fs.exists(LOCK_PATH)).toBe(false);
      expect(host.exitCode).toBe(0);
    });

    it('exits without touching the files of a daemon that has taken the lockfile over', async () => {
      const fs = new InMemoryFileSystem();
      const { host, server, watcher, logger, onShutdown, started } = startWithSocket(fs);
      const lifecycle = await started;
      const otherLock = '{"pid":54321,"startedAt":1700000000000}';
      fs.writeFile(LOCK_PATH, otherLock);

      lifecycle.shutdown();

      expect(fs.readFile(LOCK_PATH)).toBe(otherLock);
      expect(fs.exists(SOCK_PATH)).toBe(true);
      expect(server.closed).toBe(false);
      expect(logger.cleanup).not.toHaveBeenCalled();
      expect(watcher.stop).toHaveBeenCalledOnce();
      expect(onShutdown).toHaveBeenCalledOnce();
      expect(host.exitCode).toBe(0);
    });

    it.each([
      ['is missing', (fs: InMemoryFileSystem) => fs.unlink(LOCK_PATH)],
      ['is unreadable', (fs: InMemoryFileSystem) => fs.writeFile(LOCK_PATH, 'not json')],
    ])('leaves the socket when the lockfile %s', async (_label, damage) => {
      const fs = new InMemoryFileSystem();
      const { host, started } = startWithSocket(fs);
      const lifecycle = await started;
      damage(fs);

      lifecycle.shutdown();

      expect(fs.exists(SOCK_PATH)).toBe(true);
      expect(host.exitCode).toBe(0);
    });
  });
});
