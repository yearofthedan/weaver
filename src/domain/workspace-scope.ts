import type { FileSystem } from "../ports/filesystem.js";
import { EngineError } from "./errors.js";
import { isWithinWorkspace } from "./security.js";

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
    if (!this.fs.exists(filePath)) return isWithinWorkspace(filePath, this.root);
    try {
      return isWithinWorkspace(this.fs.realpath(filePath), this.fs.realpath(this.root));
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
    if (!this.contains(filePath)) {
      throw new EngineError(
        `Path is outside the workspace boundary: ${filePath}`,
        "WORKSPACE_VIOLATION",
      );
    }
    this.fs.writeFile(filePath, content);
    this.recordModified(filePath);
  }

  get modified(): string[] {
    return [...this._modified];
  }

  get skipped(): string[] {
    return [...this._skipped];
  }
}
