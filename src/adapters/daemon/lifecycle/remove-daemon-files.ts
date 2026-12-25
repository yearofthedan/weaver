import type { FileSystem } from "../../../ports/filesystem.js";
import { daemonFiles } from "./paths.js";

export function removeDaemonFiles(workspaceRoot: string, fs: FileSystem): void {
  const { socket, lockfile } = daemonFiles(workspaceRoot);
  for (const p of [socket, lockfile]) {
    try {
      fs.unlink(p);
    } catch {}
  }
}
