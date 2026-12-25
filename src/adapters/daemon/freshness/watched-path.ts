import * as path from "node:path";
import { TS_EXTENSIONS } from "../../../utils/extensions.js";
import { isInSkippedDir } from "../../../utils/file-walk.js";

export function isWatchedPath(filePath: string): boolean {
  return TS_EXTENSIONS.has(path.extname(filePath)) && !isInSkippedDir(filePath);
}
