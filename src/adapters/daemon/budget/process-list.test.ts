import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import type { ProcessInfo } from './process-list.js';
import { readProcesses } from './process-list.js';

const PARENT_MARKER = 'wv-process-parent';
const CHILD_MARKER = 'wv-process-child';
const CHILD_READY = 'wv-process-child-ready';

function spawnTree(): ChildProcess {
  const childScript = `process.stdout.write('${CHILD_READY}\\n');setTimeout(()=>{},60000)`;

  const parentScript = [
    "const { spawn } = require('node:child_process');",
    `spawn(process.execPath, ['-e', ${JSON.stringify(childScript)}, '${CHILD_MARKER}'], { stdio: ['ignore', 'inherit', 'ignore'] });`,
    'setTimeout(() => {}, 60000);',
  ].join('\n');
  return spawn(process.execPath, ['-e', parentScript, PARENT_MARKER], {
    stdio: ['ignore', 'pipe', 'ignore'],
    detached: true,
  });
}

function whenReady(proc: ChildProcess): Promise<void> {
  return new Promise((resolve) => {
    let seen = '';
    proc.stdout?.on('data', (chunk: Buffer) => {
      seen += chunk.toString();
      if (seen.includes(CHILD_READY)) resolve();
    });
  });
}

function killTree(proc: ChildProcess): void {
  if (proc.pid === undefined) return;
  try {
    process.kill(-proc.pid, 'SIGKILL');
  } catch {
    proc.kill('SIGKILL');
  }
}

function rowWith(rows: ProcessInfo[], marker: string): ProcessInfo | undefined {
  return rows.find((row) => row.args.includes(marker));
}

describe('readProcesses', () => {
  const procs: ChildProcess[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    for (const proc of procs.splice(0)) killTree(proc);
  });

  async function startTree(): Promise<void> {
    const proc = spawnTree();
    procs.push(proc);
    await whenReady(proc);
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

  test('gives up on a source that answers too slowly', async ({ dir }) => {
    const hanging = path.join(dir, 'hanging-ps');
    fs.writeFileSync(hanging, '#!/bin/sh\nsleep 5\n', { mode: 0o755 });

    const rows = await readProcesses({ source: 'ps', psPath: hanging, timeoutMs: 50 });

    expect(rows).toBeNull();
  });

  it.each([
    ['a /proc root that is not there', { source: 'proc' as const, procRoot: '/nonexistent-proc' }],
    ['a ps that is not there', { source: 'ps' as const, psPath: '/nonexistent-ps' }],
  ])('reads nothing from %s', async (_label, opts) => {
    expect(await readProcesses(opts)).toBeNull();
  });
});
