import { createHash } from 'node:crypto';
import type { FileSystem } from '../../../ports/filesystem.js';

export interface SelfWriteLedger {
  recordWrite(path: string): void;
  recordRemoval(path: string): void;
  shouldSuppress(path: string): boolean;
}

// simplified: remembers the daemon's last 1,000 writes and removals, two per moved file, so moving more than 500 source files drops the engine; upgrade when one operation on a real project moves more than that.
const MAX_ENTRIES = 1000;

const DIRECTORY_DIGEST = 'directory';

function digestOf(fs: FileSystem, path: string): string | undefined {
  try {
    if (fs.stat(path).isDirectory()) return DIRECTORY_DIGEST;
    return createHash('sha1').update(fs.readFile(path)).digest('hex');
  } catch {
    return undefined;
  }
}

export function createSelfWriteLedger(fs: FileSystem): SelfWriteLedger {
  const entries = new Map<string, string | undefined>();
  function record(path: string, digest: string | undefined): void {
    entries.delete(path);
    entries.set(path, digest);
    if (entries.size > MAX_ENTRIES) {
      const oldest = entries.keys().next().value;
      if (oldest !== undefined) entries.delete(oldest);
    }
  }

  return {
    recordWrite(path: string): void {
      const digest = digestOf(fs, path);
      if (digest !== undefined) record(path, digest);
    },

    recordRemoval(path: string): void {
      record(path, undefined);
    },

    shouldSuppress(path: string): boolean {
      if (!entries.has(path) || digestOf(fs, path) !== entries.get(path)) return false;
      entries.delete(path);
      return true;
    },
  };
}
