import * as path from "node:path";
import type { FileSystem } from "../ports/filesystem.js";
import { isOccupied } from "../ports/occupied.js";
import { EngineError } from "./errors.js";
import { isSensitiveFile } from "./sensitive-file.js";
import { isWithinWorkspace } from "./within-workspace.js";

export class WorkspaceScope {
  readonly fs: FileSystem;
  readonly root: string;
  private readonly _modified = new Set<string>();
  private readonly _skipped = new Set<string>();

  constructor(root: string, fs: FileSystem) {
    this.root = root;
    this.fs = fs;
  }

  contains(filePath: string): boolean {
    const anchor = this.nearestExisting(filePath);
    if (anchor === null) return isWithinWorkspace(filePath, this.root);
    try {
      return isWithinWorkspace(this.fs.realpath(anchor), this.fs.realpath(this.root));
    } catch {
      return false;
    }
  }

  private nearestExisting(filePath: string): string | null {
    const root = path.resolve(this.root);
    let candidate = path.resolve(filePath);
    while (!isOccupied(this.fs, candidate)) {
      const parent = path.dirname(candidate);
      if (parent === candidate || candidate === root) return null;
      candidate = parent;
    }
    return candidate;
  }

  isSensitive(filePath: string): boolean {
    if (isSensitiveFile(filePath)) return true;
    try {
      return isSensitiveFile(this.fs.realpath(filePath));
    } catch {
      return false;
    }
  }

  recordModified(filePath: string): void {
    this._modified.add(filePath);
  }

  recordRename(from: string, to: string): void {
    this._modified.delete(from);
    this._modified.add(to);
  }

  recordSkipped(filePath: string): void {
    this._skipped.add(filePath);
  }

  writeFile(filePath: string, content: string): void {
    const target = path.resolve(filePath);
    if (!this.contains(target)) {
      throw new EngineError(
        `Path is outside the workspace boundary: ${filePath}`,
        "WORKSPACE_VIOLATION",
      );
    }
    this.fs.writeFile(target, content);
    this.recordModified(filePath);
  }

  get modified(): string[] {
    return [...this._modified];
  }

  get skipped(): string[] {
    return [...this._skipped];
  }
}
