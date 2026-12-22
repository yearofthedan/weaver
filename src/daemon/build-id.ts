import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = fileURLToPath(new URL(".", import.meta.url));

export const CLI_ENTRY = path.resolve(moduleDir, "../..", "dist", "adapters", "cli", "cli.js");

export function readBuildId(): number | null {
  try {
    return fs.statSync(CLI_ENTRY).mtimeMs;
  } catch {
    return null;
  }
}

export function isSameBuild(daemonBuildId: unknown, localBuildId: number | null): boolean {
  return daemonBuildId === localBuildId;
}
