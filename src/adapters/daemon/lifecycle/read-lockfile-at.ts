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
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { pid, startedAt, usedAt } = parsed;
    if (typeof pid !== 'number' || !Number.isInteger(pid) || pid <= 0) return null;
    if (typeof startedAt !== 'number') return null;
    if (usedAt !== undefined && (typeof usedAt !== 'number' || !Number.isFinite(usedAt)))
      return null;
    return { pid, startedAt, usedAt };
  } catch {
    return null;
  }
}
