import type { FileSystem } from '../../../ports/filesystem.js';

export interface Lockfile {
  pid: number;
  startedAt: number;
  usedAt: number | undefined;
}

export function readLockfileAt(pidPath: string, fs: FileSystem): Lockfile | null {
  try {
    const parsed = JSON.parse(fs.readFile(pidPath)) as {
      pid?: unknown;
      startedAt?: unknown;
      usedAt?: unknown;
    };
    const { pid, startedAt, usedAt } = parsed;
    if (!Number.isInteger(pid) || Number(pid) <= 0) return null;
    if (typeof startedAt !== 'number') return null;
    if (usedAt !== undefined && !Number.isFinite(usedAt)) return null;
    return { pid: Number(pid), startedAt, usedAt: usedAt as number | undefined };
  } catch {
    return null;
  }
}
