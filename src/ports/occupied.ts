import * as path from 'node:path';
import type { FileSystem } from './filesystem.js';

export function isOccupied(fs: FileSystem, candidate: string): boolean {
  if (fs.exists(candidate)) return true;
  try {
    const name = path.basename(candidate);
    return fs.readdir(path.dirname(candidate)).some((entry) => entry.name === name);
  } catch {
    return false;
  }
}
