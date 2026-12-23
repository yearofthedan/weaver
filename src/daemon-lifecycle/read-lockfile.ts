import type { FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { daemonFiles } from "./paths.js";

export function readLockfile(
  workspaceRoot: string,
  fs: FileSystem = new NodeFileSystem(),
): { pid: number; startedAt: number } | null {
  try {
    const raw = fs.readFile(daemonFiles(workspaceRoot).lockfile);
    const parsed = JSON.parse(raw) as unknown;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      typeof (parsed as Record<string, unknown>).pid === "number" &&
      typeof (parsed as Record<string, unknown>).startedAt === "number"
    ) {
      return parsed as { pid: number; startedAt: number };
    }
    return null;
  } catch {
    return null;
  }
}
