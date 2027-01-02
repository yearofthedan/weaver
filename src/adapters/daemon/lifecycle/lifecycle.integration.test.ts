import * as fs from 'node:fs';
import * as net from 'node:net';
import * as path from 'node:path';
import { afterEach, describe, expect } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import type { DaemonLifecycle } from './lifecycle.js';
import { runLifecycle } from './lifecycle.js';

describe('two daemons started for one workspace', () => {
  const servers: net.Server[] = [];

  afterEach(() => {
    for (const server of servers.splice(0)) server.close();
  });

  async function start(sockPath: string, pidPath: string, pid: number): Promise<DaemonLifecycle> {
    fs.rmSync(sockPath, { force: true });
    const server = Object.assign(net.createServer(), {
      openConnections: () => 0,
      blockingConnections: () => 0,
    });
    servers.push(server);
    const lifecycle = await runLifecycle({
      sockPath,
      pidPath,
      pid,
      fs: new NodeFileSystem(),
      host: { onSignal: () => {}, exit: () => {} },
      startServer: () => server,
      startWatcher: () => ({ stop: async () => {} }),
      isBusy: () => false,
      signalReady: () => {},
    });
    if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
    return lifecycle;
  }

  function connects(sockPath: string): Promise<boolean> {
    return new Promise((resolve) => {
      const socket = net.createConnection(sockPath);
      socket.on('connect', () => {
        socket.destroy();
        resolve(true);
      });
      socket.on('error', () => resolve(false));
    });
  }

  test('keeps the second reachable when the first exits on its own', async ({ dir }) => {
    const sockPath = path.join(dir, 'd.sock');
    const pidPath = path.join(dir, 'd.pid');
    const first = await start(sockPath, pidPath, 11111);
    await start(sockPath, pidPath, 22222);

    first.shutdown();

    expect(JSON.parse(fs.readFileSync(pidPath, 'utf8'))).toMatchObject({ pid: 22222 });
    expect(await connects(sockPath)).toBe(true);
  });
});
