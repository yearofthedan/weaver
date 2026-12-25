import type { FileSystem } from "../../../ports/filesystem.js";

export interface DiskStamps {
  record(path: string): void;
  takeChange(path: string): boolean;
  isPresent(path: string): boolean;
  paths(): string[];
}

function stampOf(fs: FileSystem, path: string): string | undefined {
  try {
    const { mtimeMs, size, ino } = fs.stat(path);
    return `${mtimeMs}:${size}:${ino}`;
  } catch {
    return undefined;
  }
}

export function createDiskStamps(fs: FileSystem, isTracked: (path: string) => boolean): DiskStamps {
  const stamps = new Map<string, string | undefined>();

  return {
    record: (path) => {
      if (isTracked(path)) stamps.set(path, stampOf(fs, path));
    },
    takeChange: (path) => {
      if (!isTracked(path)) return false;
      const current = stampOf(fs, path);
      if (stamps.has(path) && stamps.get(path) === current) return false;
      stamps.set(path, current);
      return true;
    },
    isPresent: (path) => stamps.get(path) !== undefined,
    paths: () => [...stamps.keys()],
  };
}
