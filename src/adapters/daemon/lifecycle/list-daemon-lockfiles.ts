import * as path from 'node:path';
import type { DirEntry, FileSystem } from '../../../ports/filesystem.js';
import { readLockfileAt } from './read-lockfile-at.js';

export interface DaemonLockfile {
  pid: number;
  startedAt: number;
  sockPath: string;
  usedAt: number | null;
}

const LOCKFILE_NAME = /^[0-9a-f]{16}\.pid$/;
const PID_SUFFIX = '.pid';
const SOCKET_SUFFIX = '.sock';

function listCacheDir(fs: FileSystem, cacheDir: string): DirEntry[] {
  try {
    return fs.readdir(cacheDir);
  } catch {
    return [];
  }
}

export function listDaemonLockfiles(fs: FileSystem, cacheDir: string): DaemonLockfile[] {
  const lockfiles: DaemonLockfile[] = [];
  for (const entry of listCacheDir(fs, cacheDir)) {
    if (!entry.isFile() || !LOCKFILE_NAME.test(entry.name)) continue;
    const lock = readLockfileAt(path.join(cacheDir, entry.name), fs);
    if (lock === null) continue;
    const base = entry.name.slice(0, -PID_SUFFIX.length);
    lockfiles.push({
      pid: lock.pid,
      startedAt: lock.startedAt,
      sockPath: path.join(cacheDir, `${base}${SOCKET_SUFFIX}`),
      usedAt: lock.usedAt ?? null,
    });
  }
  return lockfiles;
}
