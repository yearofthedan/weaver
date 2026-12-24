import { spawnSync } from "node:child_process";
import * as path from "node:path";
import type { DirEntry, FileSystem } from "../ports/filesystem.js";
import { NodeFileSystem } from "../ports/node-filesystem.js";
import { compileGlob } from "./globs.js";

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", ".nuxt", ".output", ".vite"]);

export function isInSkippedDir(filePath: string): boolean {
  return filePath.split(path.sep).some((segment) => SKIP_DIRS.has(segment));
}

const defaultFs = new NodeFileSystem();

export function walkFiles(dir: string, extensions: string[], fs: FileSystem = defaultFs): string[] {
  const extSet = new Set(extensions);

  const result = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: dir,
    encoding: "utf8",
  });

  if (result.status === 0) {
    return result.stdout
      .split("\n")
      .filter(Boolean)
      .filter((line) => extSet.has(path.extname(line)))
      .map((line) => path.join(dir, line))
      .filter((abs) => fs.exists(abs));
  }

  return walkRecursive(dir, fs).filter((f) => extSet.has(path.extname(f)));
}

export function walkWorkspaceFiles(
  workspace: string,
  opts: { glob?: string; excludeGlob?: string; fs?: FileSystem } = {},
): string[] {
  const { glob, excludeGlob, fs = defaultFs } = opts;
  const globPred = glob ? compileGlob(glob) : null;
  const excludePred = excludeGlob ? compileGlob(excludeGlob) : null;

  const result = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: workspace,
    encoding: "utf8",
  });

  let files: string[];
  if (result.status === 0) {
    files = result.stdout
      .split("\n")
      .filter(Boolean)
      .map((line) => path.join(workspace, line));
  } else {
    files = walkRecursive(workspace, fs);
  }

  if (globPred || excludePred) {
    files = files.filter((f) => {
      const rel = path.relative(workspace, f).split(path.sep).join("/");
      if (globPred && !globPred(rel)) return false;
      if (excludePred?.(rel)) return false;
      return true;
    });
  }

  return files;
}

export function walkRecursive(dir: string, fs: FileSystem = defaultFs): string[] {
  const results: string[] = [];
  let entries: DirEntry[];
  try {
    entries = fs.readdir(dir);
  } catch {
    return results;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkRecursive(full, fs));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}
