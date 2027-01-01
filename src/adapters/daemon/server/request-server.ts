import * as net from 'node:net';

export function createRequestServer(opts: {
  enqueue: (socket: net.Socket, line: string) => void;
  onConnection: () => void;
  logError: (err: Error) => void;
}): net.Server & { openConnections: () => number } {
  let openConnections = 0;
  const server = net.createServer((socket) => {
    openConnections++;
    socket.on('close', () => {
      openConnections--;
    });
    opts.onConnection();
    let buf = '';
    socket.on('data', (chunk: Buffer) => {
      buf += chunk.toString();
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        if (line.trim()) opts.enqueue(socket, line.trim());
      }
    });
    socket.on('error', (err) => opts.logError(err));
  });
  return Object.assign(server, { openConnections: () => openConnections });
}
