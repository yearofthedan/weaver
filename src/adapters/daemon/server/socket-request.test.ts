import { describe, expect, it, vi } from 'vite-plus/test';
import { handleSocketRequest } from './socket-request.js';

function harness(buildId: number | null = 1700000000000) {
  const socket = { write: vi.fn(() => true) };
  const onActivity = vi.fn();
  const onHandled = vi.fn();
  const retire = vi.fn(() => false);
  const handle = (line: string) =>
    handleSocketRequest(socket, line, {
      workspace: '/workspace',
      buildId,
      onActivity,
      onHandled,
      retire,
    });
  return { socket, onActivity, onHandled, retire, handle };
}

describe('handleSocketRequest', () => {
  it.each([[1700000000000], [null]])(
    'answers ping with the build id it was given (%s), without counting it as activity',
    async (buildId) => {
      const { socket, onActivity, onHandled, handle } = harness(buildId);

      await handle('{"method":"ping","params":{}}');

      expect(socket.write).toHaveBeenCalledExactlyOnceWith(
        `{"status":"success","buildId":${buildId}}\n`,
      );
      expect(onActivity).not.toHaveBeenCalled();
      expect(onHandled).toHaveBeenCalledExactlyOnceWith(
        'ping',
        expect.any(Number),
        {
          status: 'success',
          buildId,
        },
        true,
      );
    },
  );

  it.each([[true], [false]])(
    'answers retire with retiring: %s and the usedAt the caller read',
    async (retiring) => {
      const { socket, onActivity, onHandled, retire, handle } = harness();
      retire.mockReturnValue(retiring);

      await handle('{"method":"retire","params":{"usedAt":1700000000123}}');

      expect(retire).toHaveBeenCalledExactlyOnceWith(1700000000123);
      expect(socket.write).toHaveBeenCalledExactlyOnceWith(
        `{"status":"success","retiring":${retiring}}\n`,
      );
      expect(onActivity).not.toHaveBeenCalled();
      expect(onHandled).toHaveBeenCalledExactlyOnceWith(
        'retire',
        expect.any(Number),
        {
          status: 'success',
          retiring,
        },
        true,
      );
    },
  );

  it('reports a dispatched request by its method, with the response it wrote', async () => {
    const { socket, onActivity, onHandled, handle } = harness();

    await handle('{"method":"nope","params":{}}');

    expect(socket.write).toHaveBeenCalledExactlyOnceWith(
      '{"status":"error","error":"UNKNOWN_METHOD","message":"Unknown method: nope"}\n',
    );
    expect(onActivity).toHaveBeenCalledOnce();
    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      'nope',
      expect.any(Number),
      {
        status: 'error',
        error: 'UNKNOWN_METHOD',
        message: 'Unknown method: nope',
      },
      true,
    );
  });

  it.each([
    ['invalid JSON', 'not json'],
    ['an envelope with no method', '{"params":{}}'],
  ])('reports %s as a PARSE_ERROR from an unknown method', async (_label, line) => {
    const { onActivity, onHandled, handle } = harness();

    await handle(line);

    expect(onActivity).not.toHaveBeenCalled();
    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      'unknown',
      expect.any(Number),
      expect.objectContaining({ status: 'error', error: 'PARSE_ERROR' }),
      false,
    );
  });

  it('reports the JSON parse error for a line that is not JSON', async () => {
    const { socket, onHandled, handle } = harness();
    const line = 'not json {{';
    let parseMessage = '';
    try {
      JSON.parse(line);
    } catch (error) {
      parseMessage = error instanceof Error ? error.message : String(error);
    }

    await handle(line);

    const response = { status: 'error', error: 'PARSE_ERROR', message: parseMessage };
    expect(socket.write).toHaveBeenCalledExactlyOnceWith(`${JSON.stringify(response)}\n`);
    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      'unknown',
      expect.any(Number),
      response,
      false,
    );
  });

  it('joins every envelope validation message', async () => {
    const { socket, onHandled, handle } = harness();

    await handle('{"method":"","params":"x"}');

    const response = {
      status: 'error',
      error: 'PARSE_ERROR',
      message: 'method is required; Invalid input: expected record, received string',
    };
    expect(socket.write).toHaveBeenCalledExactlyOnceWith(`${JSON.stringify(response)}\n`);
    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      'unknown',
      expect.any(Number),
      response,
      false,
    );
  });

  it('writes one reply when what follows the write throws', async () => {
    const { socket, onHandled, handle } = harness();
    onHandled.mockImplementation(() => {
      throw new Error('disk full');
    });

    await expect(handle('{"method":"ping","params":{}}')).rejects.toThrow('disk full');

    expect(socket.write).toHaveBeenCalledOnce();
  });

  it('reports the time the request took', async () => {
    const { onHandled, handle } = harness();
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValueOnce(1_000).mockReturnValueOnce(1_042);
    try {
      await handle('{"method":"ping","params":{}}');
    } finally {
      now.mockRestore();
    }

    expect(onHandled).toHaveBeenCalledExactlyOnceWith(
      'ping',
      42,
      { status: 'success', buildId: 1700000000000 },
      true,
    );
  });
});
