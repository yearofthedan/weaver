import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { setImmediate as immediate } from 'node:timers/promises';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import {
  killTree,
  rowWith,
  spawnProcessTree,
  whenReady,
} from '../../../__testHelpers__/process-tree.js';
import type { ProcessInfo } from './process-list.js';
import { readProcesses } from './process-list.js';

const PARENT_MARKER = 'wv-process-parent';
const CHILD_MARKER = 'wv-process-child';
const CHILD_READY = 'wv-process-child-ready';

function writeProcEntry(
  root: string,
  dirName: string,
  status: string | null,
  cmdline: string | null = 'node\0daemon\0',
): void {
  const entry = path.join(root, dirName);
  fs.mkdirSync(entry, { recursive: true });
  if (status !== null) fs.writeFileSync(path.join(entry, 'status'), status);
  if (cmdline !== null) fs.writeFileSync(path.join(entry, 'cmdline'), cmdline);
}

function statusText(opts: {
  pid?: number;
  ppid?: number;
  rssKib?: number | null;
  extra?: string[];
}): string {
  const lines = [...(opts.extra ?? [])];
  if (opts.pid !== undefined) lines.push(`Pid:\t${opts.pid}`);
  if (opts.ppid !== undefined) lines.push(`PPid:\t${opts.ppid}`);
  if (opts.rssKib !== undefined && opts.rssKib !== null) {
    lines.push(`VmRSS:\t${opts.rssKib} kB`);
  }
  return lines.join('\n');
}

function expectedRow(pid: number, ppid: number, rssKib: number, args: string[]): ProcessInfo {
  return { pid, ppid, rssBytes: rssKib * 1024, args };
}

function fakePs(dir: string, output: string): string {
  const outputPath = path.join(dir, 'ps-output.txt');
  const scriptPath = path.join(dir, 'fake-ps');
  fs.writeFileSync(outputPath, output);
  fs.writeFileSync(scriptPath, `#!/bin/sh\nexec cat '${outputPath}'\n`, { mode: 0o755 });
  return scriptPath;
}

describe('readProcesses', () => {
  const procs: ChildProcess[] = [];

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    for (const proc of procs.splice(0)) killTree(proc);
  });

  async function startTree(): Promise<void> {
    const proc = spawnProcessTree({
      parent: PARENT_MARKER,
      child: CHILD_MARKER,
      ready: CHILD_READY,
    });
    procs.push(proc);
    await whenReady(proc, CHILD_READY);
  }

  async function expectTree(source: 'proc' | 'ps'): Promise<ProcessInfo[]> {
    await startTree();
    const rows = (await readProcesses({ source })) ?? [];

    expect(rowWith(rows, PARENT_MARKER)?.rssBytes).toBeGreaterThan(0);
    const parent = rowWith(rows, PARENT_MARKER);
    const child = rowWith(rows, CHILD_MARKER);
    expect(child?.rssBytes).toBeGreaterThan(0);
    expect(child?.ppid).toBe(parent?.pid);
    return rows;
  }

  describe.skipIf(process.platform !== 'linux')('from /proc', () => {
    it('reports the pid, parent pid, resident bytes and arguments of each process', async () => {
      await expectTree('proc');
    });

    it('gives the same rows as /bin/ps', async () => {
      const fromProc = rowWith(await expectTree('proc'), CHILD_MARKER);
      const fromPs = rowWith((await readProcesses({ source: 'ps' })) ?? [], CHILD_MARKER);

      expect(fromProc).toBeDefined();
      expect(fromPs).toMatchObject({ pid: fromProc?.pid, ppid: fromProc?.ppid });
      expect(fromPs?.args).toEqual(fromProc?.args);
      expect(Math.abs((fromPs?.rssBytes ?? 0) - (fromProc?.rssBytes ?? 0))).toBeLessThan(
        1024 * 1024,
      );
    });
  });

  it('reports the same rows from /bin/ps', async () => {
    await expectTree('ps');
  });

  test('keeps a long command line whole when COLUMNS is small', async ({ dir }) => {
    vi.stubEnv('COLUMNS', '40');
    const longPath = path.join(dir, 'x'.repeat(120), 'daemon-marker');
    const script = "process.stdout.write('ready\\n');setTimeout(() => {}, 60000)";
    const proc = spawn(process.execPath, ['-e', script, longPath], {
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    try {
      if (proc.stdout === null) throw new Error('no stdout');
      await once(proc.stdout, 'data');
      const rows = (await readProcesses({ source: 'ps' })) ?? [];

      expect(rowWith(rows, longPath)?.args).toContain(longPath);
    } finally {
      proc.kill('SIGKILL');
    }
  });

  test('never runs a program named ps earlier on PATH', async ({ dir }) => {
    const decoyDir = path.join(dir, 'bin');
    fs.mkdirSync(decoyDir);
    const decoyRan = path.join(dir, 'decoy-ran');
    fs.writeFileSync(path.join(decoyDir, 'ps'), `#!/bin/sh\ntouch ${decoyRan}\nexit 1\n`, {
      mode: 0o755,
    });
    vi.stubEnv('PATH', `${decoyDir}:${process.env.PATH ?? ''}`);

    const rows = await readProcesses({ source: 'ps' });

    expect(rows?.length).toBeGreaterThan(0);
    expect(fs.existsSync(decoyRan)).toBe(false);
  });

  test('chooses /proc on Linux and ps elsewhere when no source is given', async ({ dir }) => {
    const procRoot = path.join(dir, 'proc');
    fs.mkdirSync(procRoot);
    writeProcEntry(procRoot, '111', statusText({ pid: 111, ppid: 1, rssKib: 100 }));
    const ps = fakePs(dir, '  222 1 100 /usr/bin/node daemon\n');
    const original = process.platform;

    try {
      Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
      expect(await readProcesses({ procRoot, psPath: ps })).toEqual([
        expectedRow(111, 1, 100, ['node', 'daemon']),
      ]);

      Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
      expect(await readProcesses({ procRoot, psPath: ps })).toEqual([
        expectedRow(222, 1, 100, ['/usr/bin/node', 'daemon']),
      ]);
    } finally {
      Object.defineProperty(process, 'platform', { value: original, configurable: true });
    }
  });

  test('clears its timeout once a source answers', async ({ dir }) => {
    const ps = fakePs(dir, '  101 1 1024 /usr/bin/node daemon\n');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    const rows = await readProcesses({ source: 'ps', psPath: ps, timeoutMs: 60_000 });

    expect(rows).toEqual([expectedRow(101, 1, 1024, ['/usr/bin/node', 'daemon'])]);
    expect(vi.getTimerCount()).toBe(0);
  });

  test('returns null at the timeout without waiting for the source', async ({ dir }) => {
    const hanging = path.join(dir, 'hanging-ps');
    fs.writeFileSync(hanging, '#!/bin/sh\ntrap "" TERM\nsleep 0.05\n', { mode: 0o755 });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let result: ProcessInfo[] | null | undefined;
    const pending = readProcesses({ source: 'ps', psPath: hanging, timeoutMs: 50 });
    void pending.then((rows) => {
      result = rows;
    });

    await vi.advanceTimersByTimeAsync(50);

    expect(result).toBeNull();
  });

  it('reports an unreadable ps without waiting for the timeout', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    let result: ProcessInfo[] | null | undefined;
    const pending = readProcesses({
      source: 'ps',
      psPath: '/nonexistent-ps',
      timeoutMs: 60_000,
    });
    void pending.then((rows) => {
      result = rows;
    });

    for (let turn = 0; turn < 50 && result === undefined; turn++) await immediate();

    expect(result).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('reads ps output larger than one megabyte', async ({ dir }) => {
    const count = 35_000;
    const output = Array.from(
      { length: count },
      (_, index) => `  ${1000 + index} 1 100 /usr/bin/node daemon\n`,
    ).join('');
    const ps = fakePs(dir, output);

    const rows = await readProcesses({ source: 'ps', psPath: ps });

    expect(rows?.length).toBe(count);
    expect(rows?.[0]).toEqual(expectedRow(1000, 1, 100, ['/usr/bin/node', 'daemon']));
    expect(rows?.[count - 1]).toEqual(
      expectedRow(1000 + count - 1, 1, 100, ['/usr/bin/node', 'daemon']),
    );
  });

  describe('from a fake /proc', () => {
    test('reads numeric entries and ignores other directory names', async ({ dir }) => {
      const procRoot = path.join(dir, 'proc');
      fs.mkdirSync(procRoot);
      writeProcEntry(procRoot, '4242', statusText({ pid: 4242, ppid: 17, rssKib: 2048 }));
      writeProcEntry(procRoot, '123abc', statusText({ pid: 123, ppid: 1, rssKib: 10 }));
      writeProcEntry(procRoot, 'abc123', statusText({ pid: 456, ppid: 1, rssKib: 10 }));
      writeProcEntry(procRoot, 'self', statusText({ pid: 789, ppid: 1, rssKib: 10 }));

      const rows = await readProcesses({ source: 'proc', procRoot });

      expect(rows).toEqual([expectedRow(4242, 17, 2048, ['node', 'daemon'])]);
    });

    test('ignores entries without files or fields, including a kernel thread with no VmRSS', async ({
      dir,
    }) => {
      const procRoot = path.join(dir, 'proc');
      fs.mkdirSync(procRoot);
      writeProcEntry(procRoot, '10', statusText({ pid: 10, ppid: 1, rssKib: 100 }));
      writeProcEntry(procRoot, '11', null);
      writeProcEntry(procRoot, '12', statusText({ pid: 12, ppid: 1, rssKib: 100 }), null);
      writeProcEntry(procRoot, '13', statusText({ ppid: 1, rssKib: 100 }));
      writeProcEntry(procRoot, '14', statusText({ pid: 14, rssKib: 100 }));
      writeProcEntry(procRoot, '15', statusText({ pid: 15, ppid: 1, rssKib: null }));

      const rows = await readProcesses({ source: 'proc', procRoot });

      expect(rows).toEqual([expectedRow(10, 1, 100, ['node', 'daemon'])]);
    });

    test('reads spaced status lines and ignores lines with extra field-name text', async ({
      dir,
    }) => {
      const procRoot = path.join(dir, 'proc');
      fs.mkdirSync(procRoot);
      const status = [
        'FakePid: 999',
        'Pid:  4242',
        'FakePPid: 2',
        'PPid:  17',
        'FakeVmRSS: 4096 kB',
        'VmRSS:  2048 kB',
      ].join('\n');
      writeProcEntry(procRoot, '4242', status);

      const rows = await readProcesses({ source: 'proc', procRoot });

      expect(rows).toEqual([expectedRow(4242, 17, 2048, ['node', 'daemon'])]);
    });
  });

  describe('from a fake ps', () => {
    test('parses rows with varied spacing and ignores a line that does not start with a pid', async ({
      dir,
    }) => {
      const ps = fakePs(
        dir,
        [
          'garbage 999 1 512 /bin/decoy',
          '  101 1 1024 /usr/bin/node daemon',
          '  102 2   2048 /usr/bin/node daemon',
          '  103 3 3072',
          '  104 4 4096   /usr/bin/node daemon  ',
          '  105 5 5120/usr/bin/node daemon',
        ].join('\n'),
      );

      const rows = await readProcesses({ source: 'ps', psPath: ps });

      expect(rows).toEqual([
        expectedRow(101, 1, 1024, ['/usr/bin/node', 'daemon']),
        expectedRow(102, 2, 2048, ['/usr/bin/node', 'daemon']),
        expectedRow(103, 3, 3072, []),
        expectedRow(104, 4, 4096, ['/usr/bin/node', 'daemon']),
        expectedRow(105, 5, 5120, ['/usr/bin/node', 'daemon']),
      ]);
    });
  });

  it.each([
    ['a /proc root that is not there', { source: 'proc' as const, procRoot: '/nonexistent-proc' }],
    ['a ps that is not there', { source: 'ps' as const, psPath: '/nonexistent-ps' }],
  ])('reads nothing from %s', async (_label, opts) => {
    expect(await readProcesses(opts)).toBeNull();
  });
});
