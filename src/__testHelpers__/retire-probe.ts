import * as net from 'node:net';

export type RetireReply = 'agrees' | 'declines' | 'unfielded' | 'partial';

export interface RetireProbe {
  asked: number[];
  close: () => Promise<void>;
}

const REPLIES: Record<RetireReply, string> = {
  agrees: '{"status":"success","retiring":true}\n',
  declines: '{"status":"success","retiring":false}\n',
  unfielded: '{"status":"success"}\n',
  partial: '{"status"',
};

export async function startRetireProbe(sockPath: string, reply: RetireReply): Promise<RetireProbe> {
  const asked: number[] = [];
  const sockets = new Set<net.Socket>();

  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    socket.on('data', (chunk: Buffer) => {
      const line = chunk.toString().split('\n')[0] ?? '';
      if (line === '') return;
      const request = JSON.parse(line) as { params: { usedAt: number } };
      asked.push(request.params.usedAt);
      socket.write(REPLIES[reply]);
    });
  });

  const listening = new Promise<void>((resolve) => {
    server.listen(sockPath, () => resolve());
  });
  await listening;

  return {
    asked,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
