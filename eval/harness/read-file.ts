import * as fs from "node:fs";

export function readFileOrThrow(absPath: string, notFoundMessage: string): string {
  try {
    return fs.readFileSync(absPath, "utf-8");
  } catch (err) {
    if (err instanceof Error && "code" in err && err.code === "ENOENT") {
      throw new Error(notFoundMessage);
    }
    throw err;
  }
}
