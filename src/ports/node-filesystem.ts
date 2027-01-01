import * as nodeFs from "node:fs";
import * as nodePath from "node:path";
import type { DirEntry, FileStat, FileSystem } from "./filesystem.js";

export class NodeFileSystem implements FileSystem {
  readFile(path: string): string {
    return nodeFs.readFileSync(path, "utf8");
  }

  readBytes(path: string): Buffer {
    return nodeFs.readFileSync(path);
  }

  writeFile(path: string, content: string): void {
    nodeFs.writeFileSync(path, content, "utf8");
  }

  exists(path: string): boolean {
    return nodeFs.existsSync(path);
  }

  mkdir(path: string, options?: { recursive?: boolean; mode?: number }): void {
    nodeFs.mkdirSync(path, options);
  }

  rename(oldPath: string, newPath: string): void {
    nodeFs.renameSync(oldPath, newPath);
  }

  unlink(path: string): void {
    nodeFs.unlinkSync(path);
  }

  realpath(path: string): string {
    return nodeFs.realpathSync(path);
  }

  resolve(...segments: string[]): string {
    return nodePath.resolve(...segments);
  }

  stat(path: string): FileStat {
    return nodeFs.statSync(path);
  }

  readdir(path: string): DirEntry[] {
    return nodeFs.readdirSync(path, { withFileTypes: true });
  }
}
