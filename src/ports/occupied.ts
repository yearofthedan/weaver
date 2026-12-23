import * as path from "node:path";
import type { FileSystem } from "./filesystem.js";

/**
 * True when something occupies the path itself, following no links: `exists`
 * reports a symlink whose target is missing as absent, and a caller that
 * trusted it would step over the link and judge its parent instead.
 */
export function isOccupied(fs: FileSystem, candidate: string): boolean {
  if (fs.exists(candidate)) return true;
  try {
    const name = path.basename(candidate);
    return fs.readdir(path.dirname(candidate)).some((entry) => entry.name === name);
  } catch {
    return false;
  }
}
