import * as fs from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';
import { callDaemon } from './call-daemon.js';

let sockPath: string;
let server: net.Server;
const serverSockets = new Set<net.Socket>();

function listen(onConnection: (conn: net.Socket) => void): Promise<void> {
  return new Promise((resolve) => {
    server = net.createServer((conn) => {
      serverSockets.add(conn);
      conn.on('close', () => serverSockets.delete(conn));
      onConnection(conn);
    });
    server.listen(sockPath, resolve);
  });
}

async function closeServer(): Promise<void> {
  for (const s of serverSockets) s.destroy();
  serverSockets.clear();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

async function listenAgain(onConnection: (conn: net.Socket) => void): Promise<void> {
  await closeServer();
  if (fs.existsSync(sockPath)) fs.unlinkSync(sockPath);
  await listen(onConnection);
}

beforeEach(async () => {
  sockPath = path.join(os.tmpdir(), `test-daemon-${process.pid}-${Date.now()}.sock`);
  await listen(() => {});
});

afterEach(async () => {
  await closeServer();
  if (fs.existsSync(sockPath)) fs.unlinkSync(sockPath);
});

describe('callDaemon timeout', () => {
  it('rejects when the daemon never responds within the timeout', async () => {
    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 50)).rejects.toThrow(
      /timed out/i,
    );
  });

  it('resolves normally when the daemon responds in time', async () => {
    const response = { status: 'success', filesModified: [] };

    await listenAgain((conn) => {
      conn.once('data', () => {
        conn.write(`${JSON.stringify(response)}\n`);
      });
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 1000)).resolves.toEqual(
      response,
    );
  });
});

describe('callDaemon against a daemon that closes the connection', () => {
  it('rejects with ECONNRESET when nothing was written', async () => {
    await listenAgain((conn) => {
      conn.once('data', () => conn.end());
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} })).rejects.toMatchObject({
      code: 'ECONNRESET',
    });
  }, 5000);

  it('rejects with ECONNRESET when only part of a reply arrived', async () => {
    await listenAgain((conn) => {
      conn.once('data', () => {
        conn.write('{"status":"suc');
        conn.end();
      });
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} })).rejects.toMatchObject({
      code: 'ECONNRESET',
    });
  }, 5000);
});
