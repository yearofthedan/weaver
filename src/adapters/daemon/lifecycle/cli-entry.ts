import * as path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = fileURLToPath(new URL(".", import.meta.url));

export const CLI_ENTRY = path.resolve(
  moduleDir,
  "../../../..",
  "dist",
  "adapters",
  "cli",
  "cli.js",
);
