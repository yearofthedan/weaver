import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vite-plus/test';
import type { Reply } from './request-server.js';
import { createRequestServer } from './request-server.js';

class WritableSocket extends EventEmitter {
  flush: (() => void) | undefined;
  readonly write = vi.fn((_data: string, callback?: () => void) => {
    this.flush = callback;
    return true;
  });
}

function harness() {
  const enqueue = vi.fn<(socket: Reply, line: string) => void>();
  const server = createRequestServer({
    enqueue,
    onConnection: vi.fn(),
    logError: vi.fn(),
  });
  return { server, enqueue };
}

describe('createRequestServer', () => {
  it('counts the connections open on it until each closes', () => {
    const { server } = harness();
    const first = new EventEmitter();
    const second = new EventEmitter();

    server.emit('connection', first);
    server.emit('connection', second);
    expect(server.openConnections()).toBe(2);

    first.emit('close');
    expect(server.openConnections()).toBe(1);

    second.emit('close');
    expect(server.openConnections()).toBe(0);
  });

  it('reports a connection as it opens, before any request line arrives', () => {
    const enqueue = vi.fn();
    const onConnection = vi.fn();
    const server = createRequestServer({ enqueue, onConnection, logError: vi.fn() });

    server.emit('connection', new EventEmitter());

    expect(onConnection).toHaveBeenCalledOnce();
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('enqueues each complete line of a chunk and holds the partial one', () => {
    const { server, enqueue } = harness();
    const socket = new EventEmitter();
    server.emit('connection', socket);

    socket.emit('data', Buffer.from('{"a":1}\n{"b":2}\n{"c"'));
    expect(enqueue.mock.calls.map(([, line]) => line)).toEqual(['{"a":1}', '{"b":2}']);

    socket.emit('data', Buffer.from(':3}\n'));
    expect(enqueue).toHaveBeenLastCalledWith(expect.anything(), '{"c":3}');
    expect(enqueue.mock.calls[0]?.[0]).toBe(enqueue.mock.calls[1]?.[0]);
  });

  it('ignores blank lines and trims the lines it enqueues', () => {
    const { server, enqueue } = harness();
    const socket = new EventEmitter();
    server.emit('connection', socket);

    socket.emit('data', Buffer.from('  {"a":1}  \n   \n\n{"b":2}\n'));

    expect(enqueue.mock.calls.map(([, line]) => line)).toEqual(['{"a":1}', '{"b":2}']);
  });

  it('reports a socket error to logError', () => {
    const logError = vi.fn();
    const server = createRequestServer({
      enqueue: vi.fn(),
      onConnection: vi.fn(),
      logError,
    });
    const socket = new EventEmitter();
    server.emit('connection', socket);
    const err = new Error('socket failed');

    socket.emit('error', err);

    expect(logError).toHaveBeenCalledExactlyOnceWith(err);
  });

  it('counts a connection that has sent nothing yet as blocking', () => {
    const { server } = harness();
    const socket = new EventEmitter();

    server.emit('connection', socket);

    expect(server.blockingConnections()).toBe(1);
  });

  it('does not count a connection that has only sent retire', () => {
    const { server } = harness();
    const socket = new EventEmitter();
    server.emit('connection', socket);

    socket.emit('data', Buffer.from('{"method":"retire","params":{"usedAt":1}}\n'));

    expect(server.blockingConnections()).toBe(0);
  });

  it('does not count a connection that has only sent retire and then whitespace', () => {
    const { server } = harness();
    const socket = new EventEmitter();
    server.emit('connection', socket);

    socket.emit('data', Buffer.from('{"method":"retire","params":{"usedAt":1}}\n   '));

    expect(server.blockingConnections()).toBe(0);
  });

  it('counts a connection that has sent another line, and one that adds a partial line after retire', () => {
    const { server } = harness();
    const ping = new EventEmitter();
    const malformed = new EventEmitter();
    const retiring = new EventEmitter();
    server.emit('connection', ping);
    server.emit('connection', malformed);
    server.emit('connection', retiring);

    ping.emit('data', Buffer.from('{"method":"ping","params":{}}\n'));
    malformed.emit('data', Buffer.from('not json\n'));
    retiring.emit('data', Buffer.from('{"method":"retire","params":{"usedAt":1}}\n'));
    expect(server.blockingConnections()).toBe(2);

    retiring.emit('data', Buffer.from('{"method":"ping"'));
    expect(server.blockingConnections()).toBe(3);
  });

  it('counts a connection that has sent retire again while its reply is going out', () => {
    const { server, enqueue } = harness();
    const socket = new WritableSocket();
    server.emit('connection', socket);
    socket.emit('data', Buffer.from('{"method":"retire","params":{"usedAt":1}}\n'));
    const reply = enqueue.mock.calls[0]?.[0];

    reply?.write('{"status":"success","retiring":true}\n');
    expect(server.blockingConnections()).toBe(1);

    socket.flush?.();
    expect(server.blockingConnections()).toBe(0);
  });

  it('stops counting a connection when it closes', () => {
    const { server } = harness();
    const socket = new EventEmitter();
    server.emit('connection', socket);

    socket.emit('close');

    expect(server.blockingConnections()).toBe(0);
  });
});
