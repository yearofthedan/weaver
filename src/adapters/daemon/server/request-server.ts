import * as net from 'node:net';

interface ConnectionState {
  hasLine: boolean;
  sentOther: boolean;
  pending: boolean;
  replies: number;
}

function isRetireLine(line: string): boolean {
  try {
    const parsed: unknown = JSON.parse(line);
    if (typeof parsed !== 'object' || parsed === null || !('method' in parsed)) return false;
    return parsed.method === 'retire';
  } catch {
    return false;
  }
}

interface ServerOpts {
  enqueue: (socket: Pick<net.Socket, 'write'>, line: string) => void;
  onConnection: () => void;
  logError: (err: Error) => void;
}

function createReply(socket: net.Socket, state: ConnectionState): Pick<net.Socket, 'write'> {
  const flush = (callback?: (err?: Error | null) => void) => (err?: Error | null) => {
    state.replies--;
    callback?.(err);
  };
  function write(buffer: Uint8Array | string, cb?: (err?: Error | null) => void): boolean;
  function write(
    str: string,
    encoding?: BufferEncoding,
    cb?: (err?: Error | null) => void,
  ): boolean;
  function write(
    chunk: Uint8Array | string,
    encodingOrCallback?: BufferEncoding | ((err?: Error | null) => void),
    maybeCallback?: (err?: Error | null) => void,
  ): boolean {
    state.replies++;
    if (typeof encodingOrCallback === 'string') {
      return socket.write(chunk as string, encodingOrCallback, flush(maybeCallback));
    }
    return socket.write(chunk, flush(encodingOrCallback));
  }
  return { write };
}

function handleLine(
  line: string,
  state: ConnectionState,
  reply: Pick<net.Socket, 'write'>,
  enqueue: ServerOpts['enqueue'],
): void {
  const trimmed = line.trim();
  if (!trimmed) return;
  state.hasLine = true;
  if (!isRetireLine(trimmed)) state.sentOther = true;
  enqueue(reply, trimmed);
}

function readLines(
  input: string,
  state: ConnectionState,
  reply: Pick<net.Socket, 'write'>,
  enqueue: ServerOpts['enqueue'],
): string {
  const lines = input.split('\n');
  const rest = lines.pop() ?? '';
  state.pending = rest.trim() !== '';
  for (const line of lines) handleLine(line, state, reply, enqueue);
  return rest;
}

function attachSocket(
  socket: net.Socket,
  connections: Set<ConnectionState>,
  opts: ServerOpts,
): void {
  const state: ConnectionState = { hasLine: false, sentOther: false, pending: false, replies: 0 };
  connections.add(state);
  const reply = createReply(socket, state);
  let buf = '';
  socket.on('close', () => {
    connections.delete(state);
  });
  socket.on('data', (chunk: Buffer) => {
    buf = readLines(buf + chunk.toString(), state, reply, opts.enqueue);
  });
  socket.on('error', (err) => opts.logError(err));
  opts.onConnection();
}

function countBlocking(connections: Set<ConnectionState>): number {
  let count = 0;
  for (const state of connections) {
    if (!state.hasLine || state.sentOther || state.pending || state.replies > 0) count++;
  }
  return count;
}

export function createRequestServer(
  opts: ServerOpts,
): net.Server & { openConnections: () => number; blockingConnections: () => number } {
  const connections = new Set<ConnectionState>();
  const server = net.createServer((socket) => attachSocket(socket, connections, opts));
  return Object.assign(server, {
    openConnections: () => connections.size,
    blockingConnections: () => countBlocking(connections),
  });
}
