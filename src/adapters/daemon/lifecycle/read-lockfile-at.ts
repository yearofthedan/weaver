import type { FileSystem } from "../../../ports/filesystem.js";

export function readLockfileAt(
  pidPath: string,
  fs: FileSystem,
): { pid: number; startedAt: number } | null {
  try {
    const raw = fs.readFile(pidPath);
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
