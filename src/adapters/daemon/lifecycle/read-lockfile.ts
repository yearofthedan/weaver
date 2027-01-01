import type { FileSystem } from '../../../ports/filesystem.js';
import { daemonFiles } from './paths.js';
import type { Lockfile } from './read-lockfile-at.js';
import { readLockfileAt } from './read-lockfile-at.js';

export function readLockfile(workspaceRoot: string, fs: FileSystem): Lockfile | null {
  return readLockfileAt(daemonFiles(workspaceRoot).lockfile, fs);
}
