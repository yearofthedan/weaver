import type { ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, describe, expect, vi } from 'vite-plus/test';
import { PROJECT_ROOT, fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import {
  callDaemonSocket,
  killDaemon,
  spawnAndWaitForReady,
} from '../../../__testHelpers__/process-helpers.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { readProcesses } from '../budget/process-list.js';
import { daemonFiles } from '../lifecycle/paths.js';
import { readLockfileAt } from '../lifecycle/read-lockfile-at.js';
import { removeDaemonFiles } from '../lifecycle/remove-daemon-files.js';

const nodeFs = new NodeFileSystem();
const TUNED_DAEMON = path.join(PROJECT_ROOT, 'src', '__testHelpers__', 'tuned-daemon.ts');

const TIMEOUT_MS = 3_000;
const PING_EVERY_MS = 500;
const DEADLINE_MS = 15_000;

const WORKSPACE = {
  'workspace/tsconfig.json': JSON.stringify({
    compilerOptions: { strict: true },
    include: ['src'],
  }),
  'workspace/src/a.ts': 'export const value: number = 1;\n',
};

describe('the daemon process, on its timers', () => {
  const dirs: string[] = [];
  const procs: ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
    }
  });

  async function start(root: string, ...flags: string[]) {
    const dir = path.join(root, 'workspace');
    dirs.push(dir);
    const proc = await spawnAndWaitForReady(['--workspace', dir, ...flags], {
      entry: TUNED_DAEMON,
    });
    procs.push(proc);
    return { dir, proc, ended: new Promise<void>((resolve) => proc.once('exit', () => resolve())) };
  }

  function ping(dir: string) {
    return callDaemonSocket(dir, { method: 'ping', params: {} });
  }

  async function compilerProcesses(dir: string): Promise<number> {
    const daemon = readLockfileAt(daemonFiles(dir).lockfile, nodeFs)?.pid;
    const rows = (await readProcesses()) ?? [];
    return rows.filter((row) => row.ppid === daemon && row.args.includes('--api')).length;
  }

  function write(dir: string, newText: string, oldText: string) {
    return callDaemonSocket(dir, {
      method: 'replaceText',
      params: {
        edits: [{ file: path.join(dir, 'src', 'a.ts'), line: 1, col: 30, oldText, newText }],
      },
    });
  }

  function connect(dir: string): Promise<net.Socket> {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection(daemonFiles(dir).socket, () => resolve(socket));
      socket.on('error', reject);
    });
  }

  async function forLongerThanTheTimeout(send: () => unknown): Promise<void> {
    for (let sent = 0; sent < 10; sent += 1) {
      await sleep(PING_EVERY_MS);
      await send();
    }
  }

  test('stays while new connections arrive, then exits and removes its files', async ({
    seedInlineFixture,
  }) => {
    const root = await seedInlineFixture(WORKSPACE);
    const { dir, proc, ended } = await start(root, '--exit-timeout', String(TIMEOUT_MS));

    await forLongerThanTheTimeout(async () => (await connect(dir)).end());
    expect(proc.exitCode).toBeNull();

    await ended;
    expect(fs.existsSync(daemonFiles(dir).lockfile)).toBe(false);
    expect(fs.existsSync(daemonFiles(dir).socket)).toBe(false);
  }, 30_000);

  test('stays while one open connection keeps sending requests', async ({ seedInlineFixture }) => {
    const root = await seedInlineFixture(WORKSPACE);
    const { dir, proc } = await start(root, '--exit-timeout', String(TIMEOUT_MS));
    const socket = await connect(dir);

    await forLongerThanTheTimeout(() => socket.write('{"method":"ping","params":{}}\n'));

    expect(proc.exitCode).toBeNull();
    socket.destroy();
  }, 30_000);

  test('exits when its workspace is deleted', async ({ seedInlineFixture }) => {
    const root = await seedInlineFixture(WORKSPACE);
    const { dir, ended } = await start(root, '--exit-timeout', String(10 * DEADLINE_MS));
    const { lockfile } = daemonFiles(dir);

    fs.rmSync(dir, { recursive: true });

    await ended;
    expect(fs.existsSync(lockfile)).toBe(false);
  }, 30_000);

  test('exits when its lockfile is gone', async ({ seedInlineFixture }) => {
    const root = await seedInlineFixture(WORKSPACE);
    const { dir, ended } = await start(root, '--exit-timeout', String(10 * DEADLINE_MS));

    fs.rmSync(daemonFiles(dir).lockfile);

    await ended;
  }, 30_000);

  test('stops the type-check process once no operation has run, although pings keep arriving', async ({
    seedInlineFixture,
  }) => {
    const root = await seedInlineFixture(WORKSPACE);
    const { dir } = await start(root, '--check-stop-timeout', String(TIMEOUT_MS));

    expect(await write(dir, '2', '1')).toMatchObject({ status: 'success', typeErrorCount: 0 });
    expect(await compilerProcesses(dir)).toBe(1);

    await vi.waitFor(
      async () => {
        await ping(dir);
        expect(await compilerProcesses(dir)).toBe(0);
      },
      { timeout: DEADLINE_MS, interval: PING_EVERY_MS },
    );

    expect(await write(dir, '"x"', '2')).toMatchObject({ status: 'warn', typeErrorCount: 1 });
    expect(await compilerProcesses(dir)).toBe(1);
  }, 30_000);
});
