import { describe, expect } from 'vite-plus/test';
import { startFakeDaemonServer } from '../../__testHelpers__/fake-daemon-server.js';
import { FIXTURES, fixtureTest as test } from '../../__testHelpers__/helpers.js';
import { runBuiltCliCommand } from '../../__testHelpers__/process-helpers.js';
import { NodeFileSystem } from '../../ports/node-filesystem.js';
import { removeDaemonFiles } from '../daemon/lifecycle/remove-daemon-files.js';

const nodeFs = new NodeFileSystem();

describe('a daemon that closes instead of replying', () => {
  test.afterEach(({ dir }) => {
    removeDaemonFiles(dir, nodeFs);
  });

  test('the CLI reports DAEMON_STARTING and exits 1', async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const server = await startFakeDaemonServer(dir);

    try {
      const { exitCode, stdout } = await runBuiltCliCommand(
        ['find-references', '--workspace', dir, '{"file":"src/utils.ts","line":1,"col":17}'],
        30_000,
      );

      expect(exitCode).toBe(1);
      expect(JSON.parse(stdout)).toMatchObject({ status: 'error', error: 'DAEMON_STARTING' });
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 60_000);
});
