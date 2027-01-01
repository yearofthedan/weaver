import { EventEmitter } from 'node:events';
import * as net from 'node:net';
import * as path from 'node:path';
import * as tmp from 'tmp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import type { FileSystem } from '../../../ports/filesystem.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';

const nodeFs = new NodeFileSystem();

const mockIsDaemonAlive = vi.fn<(workspaceRoot: string) => boolean>();
const mockRemoveDaemonFiles = vi.fn<(workspaceRoot: string) => void>();
const mockStopDaemon = vi.fn<(workspaceRoot: string) => Promise<void>>();
const mockSpawn = vi.fn();

let currentSockPath = '';

vi.mock('./is-daemon-alive.js', () => ({
  isDaemonAlive: (w: string) => mockIsDaemonAlive(w),
}));

vi.mock('./remove-daemon-files.js', () => ({
  removeDaemonFiles: (w: string) => mockRemoveDaemonFiles(w),
}));

vi.mock('./stop-daemon.js', () => ({
  stopDaemon: (w: string) => mockStopDaemon(w),
}));

const LOCAL_BUILD_ID = 1000;

vi.mock('./build-id.js', () => ({ readBuildId: () => LOCAL_BUILD_ID }));

vi.mock('./cli-entry.js', () => ({ CLI_ENTRY: '/fake/cli.js' }));

vi.mock('./paths.js', () => ({
  daemonFiles: (_w: string) => ({ socket: currentSockPath }),
}));

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return { ...actual, spawn: (...args: unknown[]) => mockSpawn(...args) };
});

const WORKSPACE = '/test/workspace';

function createPingServer(sockPath: string, buildId: number): Promise<net.Server> {
  return new Promise((resolve) => {
    const server = net.createServer((conn) => {
      let buf = '';
      conn.on('data', (chunk: Buffer) => {
        buf += chunk.toString();
        if (buf.includes('\n')) {
          conn.write(`${JSON.stringify({ status: 'success', buildId })}\n`);
          conn.end();
        }
      });
    });
    server.listen(sockPath, () => resolve(server));
  });
}

function createResettingServer(sockPath: string): Promise<net.Server> {
  return new Promise((resolve) => {
    const server = net.createServer((conn) => conn.destroy());
    server.listen(sockPath, () => resolve(server));
  });
}

function closeServer(server: net.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

class FakeStderr extends EventEmitter {
  destroy = vi.fn();
}

class FakeChild extends EventEmitter {
  stderr = new FakeStderr();
  unref = vi.fn();
}

function makeFakeChild(opts: { ready?: boolean; exitCode?: number } = { ready: true }) {
  const child = new FakeChild();

  if (opts.exitCode !== undefined) {
    setTimeout(() => child.emit('exit', opts.exitCode), 0);
  } else if (opts.ready !== false) {
    setTimeout(
      () => child.stderr.emit('data', Buffer.from(`${JSON.stringify({ status: 'ready' })}\n`)),
      0,
    );
  }
  return child;
}

let ensureDaemon: (workspace: string, opts: { fs: FileSystem; verbose?: boolean }) => Promise<void>;
const activeServers: net.Server[] = [];
let tmpDir: tmp.DirResult;

beforeEach(async () => {
  tmpDir = tmp.dirSync({ unsafeCleanup: true });
  currentSockPath = path.join(tmpDir.name, 'test.sock');

  mockIsDaemonAlive.mockReset().mockReturnValue(false);
  mockRemoveDaemonFiles.mockReset();
  mockStopDaemon.mockReset().mockResolvedValue(undefined);
  mockSpawn.mockReset();

  vi.resetModules();
  const mod = await import('./ensure-daemon.js');
  ensureDaemon = mod.ensureDaemon;
});

afterEach(async () => {
  vi.useRealTimers();
  for (const server of activeServers.splice(0)) await closeServer(server);
  tmpDir.removeCallback();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('ensureDaemon', () => {
  describe('stale socket', () => {
    it('removes stale files and spawns when socket exists but process is dead', async () => {
      const memFs = new InMemoryFileSystem();
      memFs.writeFile(currentSockPath, '');
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

      await ensureDaemon(WORKSPACE, { fs: memFs });

      expect(mockRemoveDaemonFiles).toHaveBeenCalledWith(WORKSPACE);
      expect(mockSpawn).toHaveBeenCalled();
    });

    it('spawns directly without cleanup when no socket file exists', async () => {
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

      await ensureDaemon(WORKSPACE, { fs: nodeFs });

      expect(mockRemoveDaemonFiles).not.toHaveBeenCalled();
      expect(mockSpawn).toHaveBeenCalled();
    });
  });

  describe('live daemon', () => {
    describe('already build-verified this session', () => {
      it('returns immediately without pinging', async () => {
        mockIsDaemonAlive.mockReturnValue(true);
        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        const tripwire = await createPingServer(currentSockPath, 99);
        activeServers.push(tripwire);

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockStopDaemon).not.toHaveBeenCalled();
        expect(mockSpawn).not.toHaveBeenCalled();
      });
    });

    describe('build matches', () => {
      it('returns without stopping or spawning', async () => {
        const server = await createPingServer(currentSockPath, LOCAL_BUILD_ID);
        activeServers.push(server);
        mockIsDaemonAlive.mockReturnValue(true);

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockSpawn).not.toHaveBeenCalled();
        expect(mockStopDaemon).not.toHaveBeenCalled();
        expect(mockRemoveDaemonFiles).not.toHaveBeenCalled();
      });

      it('caches the result so a later call in the same process does not re-ping', async () => {
        const matching = await createPingServer(currentSockPath, LOCAL_BUILD_ID);
        activeServers.push(matching);
        mockIsDaemonAlive.mockReturnValue(true);

        await ensureDaemon(WORKSPACE, { fs: nodeFs });
        await closeServer(activeServers.pop() as net.Server);

        const mismatching = await createPingServer(currentSockPath, LOCAL_BUILD_ID + 1);
        activeServers.push(mismatching);

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockStopDaemon).not.toHaveBeenCalled();
        expect(mockSpawn).not.toHaveBeenCalled();
      });
    });

    describe('build mismatch', () => {
      it('stops the old daemon and spawns a fresh one', async () => {
        const server = await createPingServer(currentSockPath, LOCAL_BUILD_ID + 1);
        activeServers.push(server);
        mockIsDaemonAlive.mockReturnValue(true);
        mockSpawn.mockImplementation(() => makeFakeChild({ ready: true }));

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockStopDaemon).toHaveBeenCalledWith(WORKSPACE);
        expect(mockSpawn).toHaveBeenCalled();
      });
    });

    describe('ping fails', () => {
      it('removes the daemon files and spawns when the socket refuses the connection', async () => {
        nodeFs.writeFile(currentSockPath, '');
        mockIsDaemonAlive.mockReturnValue(true);
        mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockRemoveDaemonFiles).toHaveBeenCalledWith(WORKSPACE);
        expect(mockStopDaemon).not.toHaveBeenCalled();
        expect(mockSpawn).toHaveBeenCalledOnce();
      });

      it('marks as verified and spawns nothing when the ping fails for another reason', async () => {
        const server = await createResettingServer(currentSockPath);
        activeServers.push(server);
        mockIsDaemonAlive.mockReturnValue(true);
        mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

        await ensureDaemon(WORKSPACE, { fs: nodeFs });

        expect(mockRemoveDaemonFiles).not.toHaveBeenCalled();
        expect(mockStopDaemon).not.toHaveBeenCalled();
        expect(mockSpawn).not.toHaveBeenCalled();
      });
    });
  });

  describe('no daemon running', () => {
    it('spawns with daemon command, workspace arg, and detached stdio options', async () => {
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

      await ensureDaemon(WORKSPACE, { fs: nodeFs });

      expect(mockSpawn).toHaveBeenCalledOnce();
      const [, spawnArgs, spawnOpts] = mockSpawn.mock.calls[0] as [
        string,
        string[],
        Record<string, unknown>,
      ];
      expect(spawnArgs).toContain('daemon');
      expect(spawnArgs).toContain('--workspace');
      expect(spawnArgs).toContain(WORKSPACE);
      expect(spawnOpts).toMatchObject({
        stdio: ['ignore', 'ignore', 'pipe'],
        detached: true,
      });
    });

    it('passes --verbose to the daemon it spawns when asked', async () => {
      mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

      await ensureDaemon(WORKSPACE, { fs: nodeFs, verbose: true });

      expect(mockSpawn.mock.calls[0][1]).toEqual([
        '/fake/cli.js',
        'daemon',
        '--workspace',
        '/test/workspace',
        '--verbose',
      ]);
    });

    it('spawns without --verbose by default, whatever WEAVER_VERBOSE says', async () => {
      vi.stubEnv('WEAVER_VERBOSE', '1');
      mockSpawn.mockReturnValue(makeFakeChild({ ready: true }));

      await ensureDaemon(WORKSPACE, { fs: nodeFs });

      expect(mockSpawn.mock.calls[0][1]).toEqual([
        '/fake/cli.js',
        'daemon',
        '--workspace',
        '/test/workspace',
      ]);
    });

    it('rejects when the daemon exits before signalling ready, leaving no timer pending', async () => {
      vi.useFakeTimers();
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockReturnValue(makeFakeChild({ exitCode: 1 }));

      const spawned = ensureDaemon(WORKSPACE, { fs: nodeFs });
      const rejection = expect(spawned).rejects.toThrow(/exited unexpectedly/i);
      await vi.advanceTimersByTimeAsync(0);
      await rejection;

      expect(vi.getTimerCount()).toBe(0);
    });

    it('rejects at 30 s, and not before, when the daemon never signals ready', async () => {
      vi.useFakeTimers();
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockReturnValue(makeFakeChild({ ready: false }));

      let rejection: Error | undefined;
      void ensureDaemon(WORKSPACE, { fs: nodeFs }).catch((err: Error) => {
        rejection = err;
      });

      await vi.advanceTimersByTimeAsync(29_999);
      expect(rejection).toBeUndefined();

      await vi.advanceTimersByTimeAsync(1);
      expect(rejection?.message).toBe('Timed out waiting for daemon ready signal');
    });

    it('rejects rather than resolving on a non-ready stderr line before crash', async () => {
      mockIsDaemonAlive.mockReturnValue(false);

      const child = new FakeChild();
      setTimeout(() => {
        child.stderr.emit('data', Buffer.from(`${JSON.stringify({ status: 'starting' })}\n`));
        child.emit('exit', 1);
      }, 0);
      mockSpawn.mockImplementation(() => child);

      await expect(ensureDaemon(WORKSPACE, { fs: nodeFs })).rejects.toThrow(/exited unexpectedly/i);
    });

    it("detaches the child's stderr pipe and exit listener and clears the ready timer so the parent can exit", async () => {
      vi.useFakeTimers();
      mockIsDaemonAlive.mockReturnValue(false);
      const child = makeFakeChild({ ready: true });
      mockSpawn.mockReturnValue(child);

      const spawned = ensureDaemon(WORKSPACE, { fs: nodeFs });
      await vi.advanceTimersByTimeAsync(0);
      await spawned;

      expect(child.stderr.destroy).toHaveBeenCalled();
      expect(child.unref).toHaveBeenCalled();
      expect(child.listenerCount('exit')).toBe(0);
      expect(child.stderr.listenerCount('data')).toBe(0);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('skips ping on the next call after a successful spawn', async () => {
      mockIsDaemonAlive.mockReturnValue(false);
      mockSpawn.mockImplementation(() => makeFakeChild({ ready: true }));
      await ensureDaemon(WORKSPACE, { fs: nodeFs });

      mockIsDaemonAlive.mockReturnValue(true);
      const tripwire = await createPingServer(currentSockPath, 99);
      activeServers.push(tripwire);

      await ensureDaemon(WORKSPACE, { fs: nodeFs });

      expect(mockStopDaemon).not.toHaveBeenCalled();
      expect(mockSpawn).toHaveBeenCalledOnce();
    });
  });
});
