import { spawn } from 'node:child_process';
import * as fs from 'node:fs';
import * as net from 'node:net';
import { describe, expect } from 'vite-plus/test';
import { startFakeDaemonServer } from '../../../__testHelpers__/fake-daemon-server.js';
import { FIXTURES, fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import { killDaemon, runBuiltCliCommand } from '../../../__testHelpers__/process-helpers.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { isDaemonAlive } from './is-daemon-alive.js';
import { daemonFiles } from './paths.js';
import { removeDaemonFiles } from './remove-daemon-files.js';

const nodeFs = new NodeFileSystem();
const DEAD_PID = 999_999_999;

function close(server: net.Server): Promise<void> {
  return new Promise((resolve) => server.close(() => resolve()));
}

function closeLeavingSocketFile(server: net.Server, socket: string): void {
  const heldAside = `${socket}.held`;
  fs.renameSync(socket, heldAside);
  server.close();
  fs.renameSync(heldAside, socket);
}

async function untilConnectionsAreRefused(socket: string): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const refused = await new Promise<boolean>((resolve) => {
      const probe = net.createConnection(socket);
      probe.on('error', (err) => resolve((err as NodeJS.ErrnoException).code === 'ECONNREFUSED'));
      probe.on('connect', () => {
        probe.destroy();
        resolve(false);
      });
    });
    if (refused) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  throw new Error(`${socket} is still accepting connections`);
}

function daemonPidOrNull(dir: string): number | null {
  const { lockfile } = daemonFiles(dir);
  if (!fs.existsSync(lockfile)) return null;
  const parsed: unknown = JSON.parse(fs.readFileSync(lockfile, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || !('pid' in parsed)) return null;
  return typeof parsed.pid === 'number' ? parsed.pid : null;
}

describe('a ping that finds no usable daemon', () => {
  test.afterEach(({ dir }) => {
    if (daemonPidOrNull(dir) !== process.pid) killDaemon(dir);
    removeDaemonFiles(dir, nodeFs);
  });

  test('starts another daemon when the socket file and the lockfile are gone', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const server = await startFakeDaemonServer(dir, () => removeDaemonFiles(dir, nodeFs));

    try {
      const { exitCode, stdout } = await runBuiltCliCommand(
        ['find-references', '--workspace', dir, '{"file":"src/utils.ts","line":1,"col":17}'],
        60_000,
      );

      expect(JSON.parse(stdout)).toMatchObject({ status: 'success' });
      expect(exitCode).toBe(0);
      expect(isDaemonAlive(dir, nodeFs)).toBe(true);
    } finally {
      await close(server);
    }
  }, 120_000);

  test('starts another daemon when the lockfile names a live process that is not a daemon', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const { socket, lockfile } = daemonFiles(dir);
    const unrelated = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], {
      stdio: 'ignore',
    });
    unrelated.unref();
    const server = await startFakeDaemonServer(dir);
    closeLeavingSocketFile(server, socket);
    await untilConnectionsAreRefused(socket);
    fs.writeFileSync(lockfile, JSON.stringify({ pid: unrelated.pid, startedAt: Date.now() }));

    try {
      expect(isDaemonAlive(dir, nodeFs)).toBe(true);

      const { exitCode, stdout } = await runBuiltCliCommand(
        ['find-references', '--workspace', dir, '{"file":"src/utils.ts","line":1,"col":17}'],
        60_000,
      );

      expect(JSON.parse(stdout)).toMatchObject({ status: 'success' });
      expect(exitCode).toBe(0);
      expect(unrelated.exitCode).toBeNull();
      expect(unrelated.signalCode).toBeNull();
    } finally {
      await close(server);
      unrelated.kill();
    }
  }, 120_000);

  test('starts another daemon when a stale socket file and lockfile were left behind', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const { socket, lockfile } = daemonFiles(dir);
    const server = await startFakeDaemonServer(dir, async (fake) => {
      fs.writeFileSync(lockfile, JSON.stringify({ pid: DEAD_PID, startedAt: Date.now() }));
      closeLeavingSocketFile(fake, socket);
      await untilConnectionsAreRefused(socket);
    });

    try {
      const { exitCode, stdout } = await runBuiltCliCommand(
        ['find-references', '--workspace', dir, '{"file":"src/utils.ts","line":1,"col":17}'],
        60_000,
      );

      expect(JSON.parse(stdout)).toMatchObject({ status: 'success' });
      expect(exitCode).toBe(0);
      expect(isDaemonAlive(dir, nodeFs)).toBe(true);
    } finally {
      await close(server);
    }
  }, 120_000);
});
