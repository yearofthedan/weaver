import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { FIXTURES, fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import { killDaemon, spawnAndWaitForReady } from '../../../__testHelpers__/process-helpers.js';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { NodeFileSystem } from '../../../ports/node-filesystem.js';
import { isDaemonAlive } from './is-daemon-alive.js';
import { removeDaemonFiles } from './remove-daemon-files.js';
import { runDaemon } from './run-daemon.js';
import { runStop } from './run-stop.js';

const nodeFs = new NodeFileSystem();

describe('runStop', () => {
  const dirs: string[] = [];
  const procs: import('node:child_process').ChildProcess[] = [];
  let writeSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    writeSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    for (const proc of procs.splice(0)) {
      if (!proc.killed) proc.kill();
    }
    for (const dir of dirs.splice(0)) {
      killDaemon(dir);
      removeDaemonFiles(dir, nodeFs);
    }
  });

  it('writes VALIDATION_ERROR and exits 1 when workspace does not exist', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as () => never);

    await expect(
      runStop({ workspace: '/nonexistent/path/xyz_test_abc', fs: nodeFs }),
    ).rejects.toThrow('EXIT');

    const output = writeSpy.mock.calls.map((c: unknown[]) => String(c[0])).join('');
    expect(output).toContain('"VALIDATION_ERROR"');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('writes stopped:false and returns when no daemon is running', async () => {
    const memFs = new InMemoryFileSystem();
    memFs.mkdir('/in-memory/workspace');

    await runStop({ workspace: '/in-memory/workspace', fs: memFs });

    const output = writeSpy.mock.calls.map((c: unknown[]) => String(c[0])).join('');
    expect(output).toContain('"stopped":false');
  });

  test('sends SIGTERM, waits, and writes stopped:true when daemon is running', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    dirs.push(dir);
    const proc = await spawnAndWaitForReady(['daemon', '--workspace', dir]);
    procs.push(proc);

    expect(isDaemonAlive(dir, nodeFs)).toBe(true);
    await runStop({ workspace: dir, fs: nodeFs });

    const output = writeSpy.mock.calls.map((c: unknown[]) => String(c[0])).join('');
    expect(output).toContain('"stopped":true');
    expect(isDaemonAlive(dir, nodeFs)).toBe(false);
  }, 15_000);
});

describe('runDaemon validation', () => {
  let writeSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    writeSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes VALIDATION_ERROR and exits 1 when workspace does not exist', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {
      throw new Error('EXIT');
    }) as () => never);

    await expect(
      runDaemon({
        workspace: '/nonexistent/path/xyz_test_abc',
        fs: nodeFs,
        createEngine: () => Promise.reject(new Error('no engine in this test')),
      }),
    ).rejects.toThrow('EXIT');

    const output = writeSpy.mock.calls.map((c: unknown[]) => String(c[0])).join('');
    expect(output).toContain('"VALIDATION_ERROR"');
    expect(exitSpy).toHaveBeenCalledWith(1);
  });
});
