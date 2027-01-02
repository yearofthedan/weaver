import { once } from 'node:events';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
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
  vi.useRealTimers();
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

describe('callDaemon total timeout', () => {
  it('clears the total timeout once the connection closes', async () => {
    vi.useFakeTimers();
    const closed: Promise<unknown>[] = [];
    await listenAgain((conn) => {
      closed.push(once(conn, 'close'));
      conn.once('data', () => conn.write(`${JSON.stringify({ status: 'success' })}\n`));
    });

    await callDaemon(sockPath, { method: 'rename', params: {} }, 1000, 1000);
    await Promise.all(closed);
    await vi.advanceTimersByTimeAsync(0);

    expect(vi.getTimerCount()).toBe(0);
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

describe('callDaemon reply handling', () => {
  it('resolves with the reply when it arrives in more than one chunk', async () => {
    const response = { status: 'success', filler: 'x'.repeat(100_000) };

    await listenAgain((conn) => {
      conn.once('data', () => {
        const line = `${JSON.stringify(response)}\n`;
        conn.write(line.slice(0, 65_536));
        conn.write(line.slice(65_536));
      });
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 5000)).resolves.toEqual(
      response,
    );
  }, 5000);

  it('resolves with the first line when the reply carries more bytes after it', async () => {
    const response = { status: 'success', filesModified: [] };

    await listenAgain((conn) => {
      conn.once('data', () =>
        conn.write(`${JSON.stringify(response)}\n{"status":"error","error":"UNKNOWN_METHOD"}\n`),
      );
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 5000)).resolves.toEqual(
      response,
    );
  }, 5000);

  it('rejects with a SyntaxError when the reply line is not JSON', async () => {
    await listenAgain((conn) => {
      conn.once('data', () => conn.write('not json\n'));
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 5000)).rejects.toThrow(
      SyntaxError,
    );
  }, 5000);

  it('closes the connection once the reply is read', async () => {
    const closed: Promise<unknown>[] = [];

    await listenAgain((conn) => {
      closed.push(once(conn, 'close'));
      conn.once('data', () => conn.write(`${JSON.stringify({ status: 'success' })}\n`));
    });

    await expect(callDaemon(sockPath, { method: 'rename', params: {} }, 5000)).resolves.toEqual({
      status: 'success',
    });

    expect(closed).toHaveLength(1);
    await Promise.all(closed);
  }, 5000);
});
