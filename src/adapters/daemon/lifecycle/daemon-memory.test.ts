import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { daemonMemoryBytes } from './daemon-memory.js';
import type { ProcessInfo } from './process-list.js';
import { readProcesses } from './process-list.js';

const PARENT_MARKER = 'wv-memory-parent';
const CHILD_MARKER = 'wv-memory-child';
const CHILD_READY = 'wv-memory-child-ready';
const HELD_BYTES = 48 * 1024 * 1024;

function spawnParent(): ChildProcess {
  const childScript = [
    `const held = Buffer.alloc(${HELD_BYTES}, 1);`,
    `process.stdout.write('${CHILD_READY}\\n');`,
    'setTimeout(() => {}, 60000);',
  ].join('\n');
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

describe('daemonMemoryBytes', () => {
  const procs: ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) killTree(proc);
  });

  async function startedRows(): Promise<ProcessInfo[]> {
    const proc = spawnParent();
    procs.push(proc);
    await whenReady(proc);
    return (await readProcesses()) ?? [];
  }

  it('counts what a childless process holds itself, and nothing for a pid it cannot find', async () => {
    const rows = await startedRows();
    const child = rowWith(rows, CHILD_MARKER);

    expect(child).toBeDefined();
    expect(daemonMemoryBytes(rows, child?.pid ?? 0)).toBe(child?.rssBytes);
    expect(daemonMemoryBytes(rows, 999_999_999)).toBe(0);
  });

  it('adds the memory of the direct child, such as the process that type-checks', async () => {
    const rows = await startedRows();
    const parent = rowWith(rows, PARENT_MARKER);
    const child = rowWith(rows, CHILD_MARKER);

    expect(child?.ppid).toBe(parent?.pid);
    expect(child?.rssBytes).toBeGreaterThan(HELD_BYTES / 2);
    expect(daemonMemoryBytes(rows, parent?.pid ?? 0)).toBe(
      (parent?.rssBytes ?? 0) + (child?.rssBytes ?? 0),
    );
  });
});
