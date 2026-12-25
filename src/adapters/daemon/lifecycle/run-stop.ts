import type { FileSystem } from "../../../ports/filesystem.js";
import { isDaemonAlive } from "./is-daemon-alive.js";
import { readLockfile } from "./read-lockfile.js";
import { removeDaemonFiles } from "./remove-daemon-files.js";
import { validateWorkspace } from "./validate-workspace.js";

export async function runStop(opts: { workspace: string; fs: FileSystem }): Promise<void> {
  const { workspace, fs } = opts;
  const wsResult = validateWorkspace(workspace, fs);
  if (!wsResult.ok) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "VALIDATION_ERROR", message: wsResult.error })}\n`,
    );
    process.exit(1);
  }
  const absWorkspace = wsResult.workspace;

  if (!isDaemonAlive(absWorkspace, fs)) {
    process.stdout.write(
      `${JSON.stringify({ status: "success", stopped: false, message: "No daemon running for this workspace" })}\n`,
    );
    return;
  }

  const lock = readLockfile(absWorkspace, fs);
  if (lock === null) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "ENGINE_ERROR", message: "Could not read lockfile" })}\n`,
    );
    process.exit(1);
  }
  process.kill(lock.pid, "SIGTERM");

  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline) {
    if (!isDaemonAlive(absWorkspace, fs)) break;
    await new Promise((r) => setTimeout(r, 50));
  }

  removeDaemonFiles(absWorkspace, fs);

  if (isDaemonAlive(absWorkspace, fs)) {
    process.stdout.write(
      `${JSON.stringify({ status: "error", error: "ENGINE_ERROR", message: "Daemon did not stop within the timeout" })}\n`,
    );
    process.exit(1);
  }

  process.stdout.write(`${JSON.stringify({ status: "success", stopped: true })}\n`);
}
