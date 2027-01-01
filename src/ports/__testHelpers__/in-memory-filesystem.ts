import * as nodePath from "node:path";
import type { DirEntry, FileStat, FileSystem } from "../filesystem.js";

interface StoredFile {
  content: string;
  mtimeMs: number;
  ino: number;
}

export class InMemoryFileSystem implements FileSystem {
  private readonly store = new Map<string, StoredFile>();
  private writes = 0;

  readFile(path: string): string {
    const file = this.store.get(path);
    if (!file) {
      throw new Error(`ENOENT: no such file or directory: '${path}'`);
    }
    return file.content;
  }

  readBytes(path: string): Buffer {
    return Buffer.from(this.readFile(path), "utf8");
  }

  writeFile(path: string, content: string): void {
    this.writes++;
    const ino = this.store.get(path)?.ino ?? this.writes;
    this.store.set(path, { content, mtimeMs: this.writes, ino });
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
    this.writeFile(marker, "");
  }

  rename(oldPath: string, newPath: string): void {
    const file = this.store.get(oldPath);
    if (file) {
      this.store.delete(oldPath);
      this.store.set(newPath, file);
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

    // oxlint-disable-next-line unicorn/no-useless-spread -- the loop adds to the map it reads, so it walks a copy.
    for (const [key, file] of [...this.store]) {
      if (!key.startsWith(oldPrefix)) continue;
      const moved = newPrefix + key.slice(oldPrefix.length);
      this.store.set(moved, file);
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

  stat(path: string): FileStat {
    if (!this.exists(path)) {
      throw new Error(`ENOENT: no such file or directory, stat '${path}'`);
    }
    const isDir = this.isDirectory(path);
    const { content, mtimeMs, ino } = this.store.get(path) ?? { content: "", mtimeMs: 0, ino: 0 };
    return { isDirectory: () => isDir, size: Buffer.byteLength(content), mtimeMs, ino };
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
