import * as path from 'node:path';
import { afterEach, describe, expect } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import type { RetireProbe, RetireReply } from '../../../__testHelpers__/retire-probe.js';
import { startRetireProbe } from '../../../__testHelpers__/retire-probe.js';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { createBudgetPass } from './budget-pass.js';
import type { ProcessInfo } from './process-list.js';

const MEGABYTE = 1024 * 1024;
const SELF_USED_AT = 5_000;

const SELF = 'aa'.repeat(8);
const DAEMON_A = 'bb'.repeat(8);
const DAEMON_B = 'cc'.repeat(8);
const DAEMON_M = 'dd'.repeat(8);
const DAEMON_O = 'ee'.repeat(8);
const DAEMON_STALE = 'ff'.repeat(8);

const SELF_PID = 901;
const PID_A = 902;
const PID_B = 903;
const PID_M = 904;
const PID_O = 905;

function lockfile(pid: number, usedAt?: number, startedAt = 1): string {
  return JSON.stringify({ pid, startedAt, ...(usedAt === undefined ? {} : { usedAt }) });
}

function daemonRow(pid: number, megabytes: number): ProcessInfo {
  return { pid, ppid: 1, rssBytes: megabytes * MEGABYTE, args: ['/usr/bin/node', 'daemon'] };
}

function otherRow(pid: number, megabytes: number): ProcessInfo {
  return { pid, ppid: 1, rssBytes: megabytes * MEGABYTE, args: ['/usr/bin/node', 'tsc'] };
}

function cacheWith(
  dir: string,
  lockfiles: Record<string, string>,
  directories: string[] = [],
): InMemoryFileSystem {
  const fs = new InMemoryFileSystem();
  fs.mkdir(dir);
  for (const name of directories) fs.mkdir(path.join(dir, name));
  for (const [name, content] of Object.entries(lockfiles)) {
    fs.writeFile(path.join(dir, name), content);
  }
  return fs;
}

class Gate {
  #resolve: () => void = () => {};
  readonly passed: Promise<void>;

  constructor() {
    this.passed = new Promise<void>((resolve) => {
      this.#resolve = resolve;
    });
  }

  open(): void {
    this.#resolve();
  }
}

describe('createBudgetPass', () => {
  const probes: RetireProbe[] = [];

  afterEach(async () => {
    for (const probe of probes.splice(0)) await probe.close();
  });

  async function probeAt(dir: string, hash: string, reply: RetireReply): Promise<RetireProbe> {
    const probe = await startRetireProbe(path.join(dir, `${hash}.sock`), reply);
    probes.push(probe);
    return probe;
  }

  function runPass(opts: {
    dir: string;
    fs: InMemoryFileSystem;
    rows: ProcessInfo[] | null;
    budgetBytes: number;
  }): Promise<void> {
    return createBudgetPass({
      cacheDir: opts.dir,
      budgetBytes: opts.budgetBytes,
      fs: opts.fs,
      selfPid: SELF_PID,
      usedAt: () => SELF_USED_AT,
      processes: async () => opts.rows,
    })();
  }

  test('asks nothing when the processes cannot be read', async ({ dir }) => {
    const fs = cacheWith(dir, { [`${DAEMON_A}.pid`]: lockfile(PID_A, 100) });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({ dir, fs, rows: null, budgetBytes: 0 });

    expect(daemon.asked).toEqual([]);
  });

  test('asks nothing when the cache directory is not there', async ({ dir }) => {
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs: new InMemoryFileSystem(),
      rows: [daemonRow(PID_A, 100)],
      budgetBytes: 0,
    });

    expect(daemon.asked).toEqual([]);
  });

  test('asks nothing while the daemons are under the budget', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
    });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100)],
      budgetBytes: 300 * MEGABYTE,
    });

    expect(daemon.asked).toEqual([]);
  });

  test('asks nothing when the daemons hold exactly the budget', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
    });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(daemon.asked).toEqual([]);
  });

  test('asks the daemon used longest ago, and stops asking once the total is under the budget', async ({
    dir,
  }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, 150),
    });
    const oldest = await probeAt(dir, DAEMON_A, 'agrees');
    const newer = await probeAt(dir, DAEMON_B, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 300 * MEGABYTE,
    });

    expect(oldest.asked).toEqual([100]);
    expect(newer.asked).toEqual([]);
  });

  test('does not count a lockfile whose pid belongs to a program that is not a daemon', async ({
    dir,
  }) => {
    const fs = cacheWith(dir, { [`${DAEMON_A}.pid`]: lockfile(PID_A, 100) });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({ dir, fs, rows: [otherRow(PID_A, 100)], budgetBytes: 0 });

    expect(daemon.asked).toEqual([]);
  });

  test('does not count a lockfile with no use time whose pid belongs to another program', async ({
    dir,
  }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_M}.pid`]: lockfile(PID_M),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
    });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), otherRow(PID_M, 100), daemonRow(PID_A, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(daemon.asked).toEqual([]);
  });

  test('counts a daemon once, keeping the newest lockfile, when a stale lockfile names its pid', async ({
    dir,
  }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT, 10),
      [`${DAEMON_STALE}.pid`]: lockfile(PID_M, 50, 1),
      [`${DAEMON_M}.pid`]: lockfile(PID_M, 50, 2),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100, 1),
    });
    const named = await probeAt(dir, DAEMON_M, 'agrees');
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_M, 100), daemonRow(PID_A, 100)],
      budgetBytes: 300 * MEGABYTE,
    });

    expect(named.asked).toEqual([50]);
    expect(daemon.asked).toEqual([]);
  });

  test('keeps the newest lockfile for a pid even when it is listed first', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT, 10),
      [`${DAEMON_M}.pid`]: lockfile(PID_M, 50, 2),
      [`${DAEMON_STALE}.pid`]: lockfile(PID_M, 50, 1),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100, 1),
    });
    const named = await probeAt(dir, DAEMON_M, 'agrees');
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_M, 100), daemonRow(PID_A, 100)],
      budgetBytes: 300 * MEGABYTE,
    });

    expect(named.asked).toEqual([50]);
    expect(daemon.asked).toEqual([]);
  });

  describe('ignores', () => {
    test.for([
      ['a lockfile naming pid 0', `${DAEMON_M}.pid`, `{"pid":0,"startedAt":1,"usedAt":50}`],
      ['a lockfile naming pid -1', `${DAEMON_M}.pid`, `{"pid":-1,"startedAt":1,"usedAt":50}`],
      [
        'a lockfile whose use time is not a number',
        `${DAEMON_M}.pid`,
        `{"pid":${PID_M},"startedAt":1,"usedAt":"soon"}`,
      ],
      [
        'a lockfile whose use time overflowed',
        `${DAEMON_M}.pid`,
        `{"pid":${PID_M},"startedAt":1,"usedAt":1e999}`,
      ],
      ['a temp file', `${DAEMON_M}.pid.7.tmp`, lockfile(PID_M, SELF_USED_AT + 1_000)],
      ['a directory named like a lockfile', `${DAEMON_M}.pid`, null],
    ] as const)('%s', async ([, name, content], { dir }) => {
      const malformed = await probeAt(dir, DAEMON_M, 'agrees');
      const daemon = await probeAt(dir, DAEMON_A, 'agrees');
      const fs = cacheWith(
        dir,
        {
          [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
          [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
          ...(content === null ? {} : { [name]: content }),
        },
        content === null ? [name] : [],
      );

      await runPass({
        dir,
        fs,
        rows: [daemonRow(SELF_PID, 150), daemonRow(PID_M, 100), daemonRow(PID_A, 100)],
        budgetBytes: 300 * MEGABYTE,
      });

      expect(malformed.asked).toEqual([]);
      expect(daemon.asked).toEqual([]);
    });
  });

  test('never asks itself, nor a daemon used after it', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, SELF_USED_AT + 1),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, SELF_USED_AT + 2),
    });
    const daemons = [
      await probeAt(dir, SELF, 'agrees'),
      await probeAt(dir, DAEMON_A, 'agrees'),
      await probeAt(dir, DAEMON_B, 'agrees'),
    ];

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 0,
    });

    expect(daemons.map((daemon) => daemon.asked)).toEqual([[], [], []]);
  });

  test('never asks a daemon whose use time is the same as its own', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, SELF_USED_AT),
    });
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100)],
      budgetBytes: 0,
    });

    expect(daemon.asked).toEqual([]);
  });

  test('never asks itself when its lockfile records an older use', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, 100, 1),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 200, 1),
    });
    const self = await probeAt(dir, SELF, 'agrees');
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100)],
      budgetBytes: 100 * MEGABYTE,
    });

    expect(self.asked).toEqual([]);
    expect(daemon.asked).toEqual([200]);
  });

  test('keeps the first daemon when two have the same oldest use time', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT, 10),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100, 1),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, 100, 1),
    });
    const first = await probeAt(dir, DAEMON_A, 'agrees');
    const second = await probeAt(dir, DAEMON_B, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(first.asked).toEqual([100]);
    expect(second.asked).toEqual([]);
  });

  test('starts a new pass after the previous one finishes', async ({ dir }) => {
    const fs = cacheWith(dir, {});
    let calls = 0;
    const startPass = createBudgetPass({
      cacheDir: dir,
      budgetBytes: 0,
      fs,
      selfPid: SELF_PID,
      usedAt: () => SELF_USED_AT,
      processes: async () => {
        calls++;
        return [];
      },
    });

    await startPass();
    expect(calls).toBe(1);

    await startPass();
    expect(calls).toBe(2);
  });

  test('asks the next daemon along when one declines, and asks it only once', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, 150),
    });
    const declining = await probeAt(dir, DAEMON_A, 'declines');
    const agreeing = await probeAt(dir, DAEMON_B, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(declining.asked).toEqual([100]);
    expect(agreeing.asked).toEqual([150]);
  });

  test('asks the next daemon along when one never finishes its answer', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, 150),
    });
    const slow = await probeAt(dir, DAEMON_A, 'partial');
    const agreeing = await probeAt(dir, DAEMON_B, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(slow.asked).toEqual([100]);
    expect(agreeing.asked).toEqual([150]);
  });

  test('asks no further daemon when one cannot be reached', async ({ dir }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
      [`${DAEMON_B}.pid`]: lockfile(PID_B, 150),
    });
    const agreeing = await probeAt(dir, DAEMON_B, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_A, 100), daemonRow(PID_B, 100)],
      budgetBytes: 250 * MEGABYTE,
    });

    expect(agreeing.asked).toEqual([]);
  });

  test('counts a daemon with no use time, from an older weaver, and never asks it', async ({
    dir,
  }) => {
    const fs = cacheWith(dir, {
      [`${SELF}.pid`]: lockfile(SELF_PID, SELF_USED_AT),
      [`${DAEMON_O}.pid`]: lockfile(PID_O),
      [`${DAEMON_A}.pid`]: lockfile(PID_A, 100),
    });
    const older = await probeAt(dir, DAEMON_O, 'agrees');
    const daemon = await probeAt(dir, DAEMON_A, 'agrees');

    await runPass({
      dir,
      fs,
      rows: [daemonRow(SELF_PID, 150), daemonRow(PID_O, 100), daemonRow(PID_A, 100)],
      budgetBytes: 150 * MEGABYTE,
    });

    expect(older.asked).toEqual([]);
    expect(daemon.asked).toEqual([100]);
  });

  test('runs one pass at a time, and a request during a pass causes one more', async ({ dir }) => {
    const fs = cacheWith(dir, {});
    const gates: Gate[] = [];
    const secondPassStarted = new Gate();
    let calls = 0;
    let concurrent = 0;
    let peak = 0;

    const startPass = createBudgetPass({
      cacheDir: dir,
      budgetBytes: 0,
      fs,
      selfPid: SELF_PID,
      usedAt: () => SELF_USED_AT,
      processes: async () => {
        calls++;
        if (calls === 2) secondPassStarted.open();
        concurrent++;
        peak = Math.max(peak, concurrent);
        const gate = new Gate();
        gates.push(gate);
        await gate.passed;
        concurrent--;
        return [];
      },
    });

    const first = startPass();
    startPass();
    expect(calls).toBe(1);

    gates[0]?.open();
    await secondPassStarted.passed;

    expect(calls).toBe(2);
    expect(peak).toBe(1);

    gates[1]?.open();
    await first;

    expect(calls).toBe(2);
    expect(gates).toHaveLength(2);
    expect(peak).toBe(1);
  });
});
