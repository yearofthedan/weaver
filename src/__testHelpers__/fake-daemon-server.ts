import * as fs from 'node:fs';
import * as net from 'node:net';
import { readBuildId } from '../adapters/daemon/lifecycle/build-id.js';
import { daemonFiles } from '../adapters/daemon/lifecycle/paths.js';

export function startFakeDaemonServer(
  workspace: string,
  beforeAnsweringPing: (server: net.Server) => void | Promise<void> = () => {},
): Promise<net.Server> {
  const { dir, socket, lockfile } = daemonFiles(workspace);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(lockfile, JSON.stringify({ pid: process.pid, startedAt: Date.now() }));

  return new Promise<net.Server>((resolve) => {
    const server = net.createServer((conn) => {
      let buf = '';
      conn.on('error', () => {});
      conn.on('data', async (chunk: Buffer) => {
        buf += chunk.toString();
        if (!buf.includes('\n')) return;
        if (methodOf(buf) === 'ping') {
          await beforeAnsweringPing(server);
          conn.write(`${JSON.stringify({ status: 'success', buildId: readBuildId() })}\n`);
          return;
        }
        conn.end();
      });
    });
    server.listen(socket, () => resolve(server));
  });
}

function methodOf(line: string): string | undefined {
  const request: unknown = JSON.parse(line);
  if (typeof request !== 'object' || request === null || !('method' in request)) return undefined;
  return typeof request.method === 'string' ? request.method : undefined;
}
