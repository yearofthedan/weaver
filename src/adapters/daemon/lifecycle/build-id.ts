import * as fs from "node:fs";
import { CLI_ENTRY } from "./cli-entry.js";

export function readBuildId(): number | null {
  try {
    return fs.statSync(CLI_ENTRY).mtimeMs;
  } catch {
    return null;
  }
}
