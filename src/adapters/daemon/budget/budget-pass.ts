import type { FileSystem } from '../../../ports/filesystem.js';
import type { DaemonLockfile } from '../lifecycle/list-daemon-lockfiles.js';
import { listDaemonLockfiles } from '../lifecycle/list-daemon-lockfiles.js';
import { askRetire } from './ask-retire.js';
import { daemonMemoryBytes } from './daemon-memory.js';
import type { ProcessInfo } from './process-list.js';
import { readProcesses } from './process-list.js';

export interface BudgetPassOpts {
  cacheDir: string;
  budgetBytes: number;
  fs: FileSystem;
  selfPid: number;
  usedAt: () => number;
  processes?: () => Promise<ProcessInfo[] | null>;
}

interface CountedDaemon extends DaemonLockfile {
  bytes: number;
}

interface RetireTarget {
  pid: number;
  sockPath: string;
  usedAt: number;
  bytes: number;
}

const DAEMON_ARG = 'daemon';
const RETIRE_TIMEOUT_MS = 1_000;

function countedDaemons(rows: ProcessInfo[], fs: FileSystem, cacheDir: string): CountedDaemon[] {
  const newest = new Map<number, DaemonLockfile>();
  for (const lockfile of listDaemonLockfiles(fs, cacheDir)) {
    if (!rows.some((row) => row.pid === lockfile.pid && row.args.includes(DAEMON_ARG))) continue;
    const current = newest.get(lockfile.pid);
    if (current === undefined || lockfile.startedAt > current.startedAt) {
      newest.set(lockfile.pid, lockfile);
    }
  }
  return [...newest.values()].map((lockfile) => ({
    ...lockfile,
    bytes: daemonMemoryBytes(rows, lockfile.pid),
  }));
}

function oldestAskable(
  counted: CountedDaemon[],
  selfPid: number,
  selfUsedAt: number,
  asked: Set<number>,
): RetireTarget | undefined {
  let target: RetireTarget | undefined;
  let oldest = Infinity;
  for (const daemon of counted) {
    const { usedAt } = daemon;
    if (daemon.pid === selfPid) continue;
    if (usedAt === null || usedAt >= selfUsedAt || usedAt >= oldest) continue;
    if (asked.has(daemon.pid)) continue;
    target = { pid: daemon.pid, sockPath: daemon.sockPath, usedAt, bytes: daemon.bytes };
    oldest = usedAt;
  }
  return target;
}

async function retireUntilUnder(
  counted: CountedDaemon[],
  selfPid: number,
  selfUsedAt: number,
  budgetBytes: number,
): Promise<void> {
  const asked = new Set<number>();
  let total = counted.reduce((sum, daemon) => sum + daemon.bytes, 0);
  while (total > budgetBytes) {
    const target = oldestAskable(counted, selfPid, selfUsedAt, asked);
    if (target === undefined) break;
    asked.add(target.pid);
    const answer = await askRetire(target.sockPath, target.usedAt, RETIRE_TIMEOUT_MS);
    if (answer.retiring || !answer.reachable) total -= target.bytes;
  }
}

export function createBudgetPass(opts: BudgetPassOpts): () => Promise<void> {
  const read = opts.processes ?? readProcesses;
  let inFlight: Promise<void> | null = null;
  let again = false;

  async function pass(): Promise<void> {
    const rows = await read();
    if (rows === null) return;
    const counted = countedDaemons(rows, opts.fs, opts.cacheDir);
    await retireUntilUnder(counted, opts.selfPid, opts.usedAt(), opts.budgetBytes);
  }

  async function run(): Promise<void> {
    try {
      do {
        again = false;
        await pass();
      } while (again);
    } finally {
      inFlight = null;
    }
  }

  return () => {
    const running = inFlight;
    if (running !== null) {
      again = true;
      return running;
    }
    inFlight = run();
    return inFlight;
  };
}
