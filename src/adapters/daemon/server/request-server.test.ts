import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vite-plus/test';
import { createRequestServer } from './request-server.js';

describe('createRequestServer', () => {
  it('counts the connections open on it until each closes', () => {
    const server = createRequestServer({
      enqueue: vi.fn(),
      onConnection: vi.fn(),
      logError: vi.fn(),
    });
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
    const enqueue = vi.fn();
    const socket = new EventEmitter();
    const server = createRequestServer({ enqueue, onConnection: vi.fn(), logError: vi.fn() });
    server.emit('connection', socket);

    socket.emit('data', Buffer.from('{"a":1}\n{"b":2}\n{"c"'));
    expect(enqueue.mock.calls).toEqual([
      [socket, '{"a":1}'],
      [socket, '{"b":2}'],
    ]);

    socket.emit('data', Buffer.from(':3}\n'));
    expect(enqueue).toHaveBeenLastCalledWith(socket, '{"c":3}');
  });
});
