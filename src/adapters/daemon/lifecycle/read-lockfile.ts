import type { FileSystem } from "../../../ports/filesystem.js";
import { daemonFiles } from "./paths.js";
import { readLockfileAt } from "./read-lockfile-at.js";

export function readLockfile(
  workspaceRoot: string,
  fs: FileSystem,
): { pid: number; startedAt: number } | null {
  return readLockfileAt(daemonFiles(workspaceRoot).lockfile, fs);
}
