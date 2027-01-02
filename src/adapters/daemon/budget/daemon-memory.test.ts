import type { ChildProcess } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import {
  killTree,
  rowWith,
  spawnProcessTree,
  whenReady,
} from '../../../__testHelpers__/process-tree.js';
import { daemonMemoryBytes } from './daemon-memory.js';
import type { ProcessInfo } from './process-list.js';
import { readProcesses } from './process-list.js';

const PARENT_MARKER = 'wv-memory-parent';
const CHILD_MARKER = 'wv-memory-child';
const CHILD_READY = 'wv-memory-child-ready';
const HELD_BYTES = 48 * 1024 * 1024;

describe('daemonMemoryBytes', () => {
  const procs: ChildProcess[] = [];

  afterEach(() => {
    for (const proc of procs.splice(0)) killTree(proc);
  });

  async function startedRows(): Promise<ProcessInfo[]> {
    const proc = spawnProcessTree(
      { parent: PARENT_MARKER, child: CHILD_MARKER, ready: CHILD_READY },
      { heldBytes: HELD_BYTES },
    );
    procs.push(proc);
    await whenReady(proc, CHILD_READY);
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
