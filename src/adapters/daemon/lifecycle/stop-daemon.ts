import type { FileSystem } from "../../../ports/filesystem.js";
import { isDaemonAlive } from "./is-daemon-alive.js";
import { readLockfile } from "./read-lockfile.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";

export async function stopDaemon(
  workspaceRoot: string,
  opts: { fs: FileSystem; timeoutMs?: number },
): Promise<void> {
  const { fs, timeoutMs = 5_000 } = opts;
  const lock = readLockfile(workspaceRoot, fs);
  if (lock === null) return;
  try {
    process.kill(lock.pid, "SIGTERM");
  } catch {}
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isDaemonAlive(workspaceRoot, fs)) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  removeDaemonFiles(workspaceRoot, fs);
}
