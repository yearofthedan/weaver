import * as net from 'node:net';

export function callDaemon(
  sockPath: string,
  req: object,
  timeoutMs = 30_000,
  totalTimeoutMs = 0,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(sockPath);
    let buf = '';

    socket.setTimeout(timeoutMs);

    socket.on('timeout', () => {
      socket.destroy(new Error(`callDaemon timed out after ${timeoutMs}ms`));
    });

    if (totalTimeoutMs > 0) {
      const totalTimer = setTimeout(() => {
        socket.destroy(new Error(`callDaemon timed out after ${totalTimeoutMs}ms in total`));
      }, totalTimeoutMs);
      socket.on('close', () => clearTimeout(totalTimer));
    }

    socket.on('connect', () => {
      socket.write(`${JSON.stringify(req)}\n`);
    });

    socket.on('data', (chunk: Buffer) => {
      buf += chunk.toString();
      const nl = buf.indexOf('\n');
      if (nl !== -1) {
        try {
          resolve(JSON.parse(buf.slice(0, nl)));
        } catch (e) {
          reject(e);
        }
        socket.destroy();
      }
    });

    socket.on('close', () => {
      reject(
        Object.assign(new Error('daemon closed the connection before sending a complete reply'), {
          code: 'ECONNRESET',
        }),
      );
    });

    socket.on('error', reject);
  });
}
