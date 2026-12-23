import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { daemonFiles } from "./paths.js";
import { readLockfile } from "./read-lockfile.js";

export function isDaemonAlive(
  workspaceRoot: string,
  fs: FileSystem = new NodeFileSystem(),
): boolean {
  const lock = readLockfile(workspaceRoot, fs);
  if (lock === null) return false;
  try {
    process.kill(lock.pid, 0);
  } catch {
    return false;
  }
  return fs.exists(daemonFiles(workspaceRoot).socket);
}
