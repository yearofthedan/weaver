import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { daemonFiles } from './paths.js';
import { requestDaemon } from './request-daemon.js';

const mocks = vi.hoisted(() => ({ ensureDaemon: vi.fn(), callDaemon: vi.fn() }));

vi.mock('./ensure-daemon.js', () => ({
  ensureDaemon: (...args: unknown[]) => mocks.ensureDaemon(...args),
}));

vi.mock('./call-daemon.js', () => ({
  callDaemon: (...args: unknown[]) => mocks.callDaemon(...args),
}));

const WORKSPACE = '/test/workspace';
const SOCKET = daemonFiles(WORKSPACE).socket;
const REQUEST = { method: 'findReferences', params: { file: `${WORKSPACE}/src/a.ts` } };
const REPLY = { status: 'success', references: [] };

const nodeFs = new NodeFileSystem();

function connectFailure(code: string): NodeJS.ErrnoException {
  return Object.assign(new Error(`connect ${code} ${SOCKET}`), { code });
}

beforeEach(() => {
  mocks.ensureDaemon.mockReset().mockResolvedValue(undefined);
  mocks.callDaemon.mockReset();
});

describe('requestDaemon', () => {
  it('returns the reply of a first attempt that connects', async () => {
    mocks.callDaemon.mockResolvedValue(REPLY);

    await expect(requestDaemon(WORKSPACE, REQUEST, { fs: nodeFs })).resolves.toEqual(REPLY);

    expect(mocks.ensureDaemon).toHaveBeenCalledTimes(1);
    expect(mocks.callDaemon).toHaveBeenCalledTimes(1);
  });

  describe.each(['ENOENT', 'ECONNREFUSED'] as const)('%s from connecting', (code) => {
    it('ensures a daemon again and sends the request once more', async () => {
      mocks.callDaemon.mockRejectedValueOnce(connectFailure(code)).mockResolvedValueOnce(REPLY);

      await expect(requestDaemon(WORKSPACE, REQUEST, { fs: nodeFs })).resolves.toEqual(REPLY);

      expect(mocks.ensureDaemon).toHaveBeenCalledTimes(2);
      expect(mocks.callDaemon).toHaveBeenCalledTimes(2);
      expect(mocks.callDaemon).toHaveBeenNthCalledWith(1, SOCKET, REQUEST);
      expect(mocks.callDaemon).toHaveBeenNthCalledWith(2, SOCKET, REQUEST);
    });

    it('reports the second failure without a third attempt', async () => {
      mocks.callDaemon.mockRejectedValue(connectFailure(code));

      await expect(requestDaemon(WORKSPACE, REQUEST, { fs: nodeFs })).rejects.toMatchObject({
        code,
      });

      expect(mocks.ensureDaemon).toHaveBeenCalledTimes(2);
      expect(mocks.callDaemon).toHaveBeenCalledTimes(2);
    });
  });

  it.each([
    ['a reset connection', Object.assign(new Error('read ECONNRESET'), { code: 'ECONNRESET' })],
    ['a timeout', new Error('callDaemon timed out after 30000ms')],
  ])('reports %s without sending the request again', async (_label, err) => {
    mocks.callDaemon.mockRejectedValue(err);

    await expect(requestDaemon(WORKSPACE, REQUEST, { fs: nodeFs })).rejects.toThrow(err.message);

    expect(mocks.ensureDaemon).toHaveBeenCalledTimes(1);
    expect(mocks.callDaemon).toHaveBeenCalledTimes(1);
  });
});
