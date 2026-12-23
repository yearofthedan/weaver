import * as nodePath from "node:path";
import type { DirEntry, FileSystem } from "../filesystem.js";

export class InMemoryFileSystem implements FileSystem {
  private readonly store = new Map<string, string>();

  readFile(path: string): string {
    if (!this.store.has(path)) {
      throw new Error(`ENOENT: no such file or directory: '${path}'`);
    }
    return this.store.get(path) as string;
  }

  writeFile(path: string, content: string): void {
    this.store.set(path, content);
  }

  exists(path: string): boolean {
    if (this.store.has(path)) return true;
    const prefix = path.endsWith("/") ? path : `${path}/`;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) return true;
    }
    return false;
  }

  mkdir(path: string, _options?: { recursive?: boolean; mode?: number }): void {
    const marker = path.endsWith("/") ? path : `${path}/`;
    this.store.set(marker, "");
  }

  rename(oldPath: string, newPath: string): void {
    if (this.store.has(oldPath)) {
      const content = this.store.get(oldPath) as string;
      this.store.delete(oldPath);
      this.store.set(newPath, content);
      return;
    }
    if (this.isDirectory(oldPath)) {
      this.renameDirectory(oldPath, newPath);
      return;
    }
    throw new Error(`ENOENT: no such file or directory: '${oldPath}'`);
  }

  private renameDirectory(oldPath: string, newPath: string): void {
    const oldPrefix = oldPath.endsWith("/") ? oldPath : `${oldPath}/`;
    const newPrefix = newPath.endsWith("/") ? newPath : `${newPath}/`;

    for (const key of [...this.store.keys()]) {
      if (!key.startsWith(oldPrefix)) continue;
      const moved = newPrefix + key.slice(oldPrefix.length);
      this.store.set(moved, this.store.get(key) as string);
      this.store.delete(key);
    }
  }

  unlink(path: string): void {
    if (!this.store.has(path)) {
      throw new Error(`ENOENT: no such file or directory: '${path}'`);
    }
    this.store.delete(path);
  }

  realpath(path: string): string {
    return path;
  }

  resolve(...segments: string[]): string {
    return nodePath.resolve(...segments);
  }

  stat(path: string): { isDirectory(): boolean } {
    if (!this.exists(path)) {
      throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
    }
    const isDir = this.isDirectory(path);
    return { isDirectory: () => isDir };
  }

  readdir(path: string): DirEntry[] {
    if (!this.isDirectory(path)) {
      throw new Error(`ENOTDIR: not a directory: '${path}'`);
    }
    const prefix = path.endsWith("/") ? path : `${path}/`;
    const dirs = new Set<string>();
    const files = new Set<string>();
    for (const key of this.store.keys()) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      if (rest === "") continue;
      const slash = rest.indexOf("/");
      if (slash === -1) files.add(rest);
      else dirs.add(rest.slice(0, slash));
    }
    return [...new Set([...dirs, ...files])].map((name) => {
      const isDir = dirs.has(name);
      return { name, isDirectory: () => isDir, isFile: () => !isDir };
    });
  }

  private isDirectory(path: string): boolean {
    if (path.endsWith("/")) return true;
    const prefix = `${path}/`;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) return true;
    }
    return false;
  }
}
