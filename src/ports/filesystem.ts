export interface DirEntry {
  name: string;
  isDirectory(): boolean;
  isFile(): boolean;
}

export interface FileStat {
  isDirectory(): boolean;
  size: number;
  mtimeMs: number;
  ino: number;
}

export interface FileSystem {
  readFile(path: string): string;
  readBytes(path: string): Buffer;
  writeFile(path: string, content: string): void;
  exists(path: string): boolean;
  mkdir(path: string, options?: { recursive?: boolean; mode?: number }): void;
  rename(oldPath: string, newPath: string): void;
  unlink(path: string): void;
  realpath(path: string): string;
  resolve(...segments: string[]): string;
  stat(path: string): FileStat;
  readdir(path: string): DirEntry[];
}
