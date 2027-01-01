import * as nodePath from "node:path";
import type { DirEntry, FileStat, FileSystem } from "../../../ports/filesystem.js";
import { TS_EXTENSIONS } from "../../../utils/extensions.js";
import { walkRecursive } from "../../../utils/file-walk.js";
import type { SelfWriteLedger } from "./self-write-ledger.js";

export class RecordingFileSystem implements FileSystem {
  constructor(
    private readonly inner: FileSystem,
    private readonly ledger: SelfWriteLedger,
    private readonly onMutated: (path: string) => void,
  ) {}

  readFile(path: string): string {
    return this.inner.readFile(path);
  }

  readBytes(path: string): Buffer {
    return this.inner.readBytes(path);
  }

  writeFile(path: string, content: string): void {
    this.inner.writeFile(path, content);
    this.ledger.recordWrite(path);
    this.onMutated(path);
  }

  exists(path: string): boolean {
    return this.inner.exists(path);
  }

  mkdir(path: string, options?: { recursive?: boolean }): void {
    this.inner.mkdir(path, options);
    this.ledger.recordWrite(path);
  }

  rename(oldPath: string, newPath: string): void {
    this.inner.rename(oldPath, newPath);
    if (this.inner.stat(newPath).isDirectory()) {
      this.recordDirectoryRename(oldPath, newPath);
    } else {
      this.ledger.recordRemoval(oldPath);
      this.ledger.recordWrite(newPath);
      this.onMutated(oldPath);
      this.onMutated(newPath);
    }
  }

  unlink(path: string): void {
    this.inner.unlink(path);
    this.ledger.recordRemoval(path);
    this.onMutated(path);
  }

  realpath(path: string): string {
    return this.inner.realpath(path);
  }

  resolve(...segments: string[]): string {
    return this.inner.resolve(...segments);
  }

  stat(path: string): FileStat {
    return this.inner.stat(path);
  }

  readdir(path: string): DirEntry[] {
    return this.inner.readdir(path);
  }

  private recordDirectoryRename(oldPath: string, newPath: string): void {
    for (const newFile of walkRecursive(newPath, this.inner)) {
      const relative = nodePath.relative(newPath, newFile);
      const oldFile = nodePath.join(oldPath, relative);
      if (TS_EXTENSIONS.has(nodePath.extname(newFile))) {
        this.ledger.recordRemoval(oldFile);
        this.ledger.recordWrite(newFile);
      }
      this.onMutated(oldFile);
      this.onMutated(newFile);
    }
  }
}
