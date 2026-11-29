import * as path from "node:path";
import { EngineError } from "../domain/errors.js";
import type { FileSystem } from "../ports/filesystem.js";
import { TS_EXTENSIONS } from "./extensions.js";

const UNSUPPORTED_EXTENSION = ".vue";

/**
 * Resolve `filePath` to an absolute path and assert it exists.
 * Throws FILE_NOT_FOUND if the file is missing.
 * Returns the resolved absolute path.
 *
 * Existence is checked through the `FileSystem` port so callers can run against
 * an in-memory filesystem without writing to disk.
 */
export function assertFileExists(filePath: string, fs: FileSystem): string {
  const abs = fs.resolve(filePath);
  if (!fs.exists(abs)) {
    throw new EngineError(`File not found: ${filePath}`, "FILE_NOT_FOUND");
  }
  return abs;
}

/**
 * Assert `filePath` is a file weaver can analyse. Throws NOT_SUPPORTED, naming
 * the path the caller supplied, for an extension no compiler-backed command
 * handles.
 */
export function assertSupportedSourceFile(filePath: string): void {
  if (path.extname(filePath).toLowerCase() !== UNSUPPORTED_EXTENSION) return;
  throw new EngineError(
    `Not a supported source file: ${filePath} — weaver handles ${[...TS_EXTENSIONS].join(", ")}`,
    "NOT_SUPPORTED",
  );
}
