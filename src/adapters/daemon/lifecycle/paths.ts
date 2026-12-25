import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

const CACHE_DIR = path.join(os.homedir(), ".cache", "weaver");

function workspaceHash(workspaceRoot: string): string {
  let canonical = workspaceRoot;
  try {
    canonical = fs.realpathSync(workspaceRoot);
  } catch {}
  return crypto.createHash("sha1").update(canonical).digest("hex").slice(0, 16);
}

export function daemonFiles(workspaceRoot: string): {
  dir: string;
  socket: string;
  lockfile: string;
  logfile: string;
} {
  const base = path.join(CACHE_DIR, workspaceHash(workspaceRoot));
  return {
    dir: CACHE_DIR,
    socket: `${base}.sock`,
    lockfile: `${base}.pid`,
    logfile: `${base}.log`,
  };
}
