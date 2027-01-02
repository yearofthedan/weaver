import * as net from 'node:net';

export type RetireReply = 'agrees' | 'declines' | 'unfielded' | 'partial' | 'dribbles' | 'closes';

export interface RetireProbe {
  asked: number[];
  connectionsClosed: Promise<void>[];
  close: () => Promise<void>;
}

const REPLIES: Record<Exclude<RetireReply, 'dribbles' | 'closes'>, string> = {
  agrees: '{"status":"success","retiring":true}\n',
  declines: '{"status":"success","retiring":false}\n',
  unfielded: '{"status":"success"}\n',
  partial: '{"status"',
};

const DRIBBLE_MS = 200;

export async function startRetireProbe(sockPath: string, reply: RetireReply): Promise<RetireProbe> {
  const asked: number[] = [];
  const sockets = new Set<net.Socket>();
  const connectionsClosed: Promise<void>[] = [];

  function answer(socket: net.Socket): void {
    if (reply === 'dribbles') {
      const timer = setInterval(() => socket.write(' '), DRIBBLE_MS);
      socket.on('close', () => clearInterval(timer));
      return;
    }
    if (reply === 'closes') {
      socket.destroy();
      return;
    }
    socket.write(REPLIES[reply]);
  }

  const server = net.createServer((socket) => {
    sockets.add(socket);
    connectionsClosed.push(
      new Promise<void>((resolve) => {
        socket.once('close', () => {
          sockets.delete(socket);
          resolve();
        });
      }),
    );
    socket.on('error', () => {});
    socket.on('data', (chunk: Buffer) => {
      const line = chunk.toString().split('\n')[0] ?? '';
      if (line === '') return;
      const request = JSON.parse(line) as { params: { usedAt: number } };
      asked.push(request.params.usedAt);
      answer(socket);
    });
  });

  const listening = new Promise<void>((resolve) => {
    server.listen(sockPath, () => resolve());
  });
  await listening;

  return {
    asked,
    connectionsClosed,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
