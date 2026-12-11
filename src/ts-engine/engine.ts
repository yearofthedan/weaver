import type { WorkspaceScope } from "../domain/workspace-scope.js";
import type {
  DefinitionLocation,
  DeleteFileActionResult,
  Engine,
  ExtractFunctionResult,
  MoveFileActionResult,
  SpanLocation,
} from "../operations/engine.js";
import type { GetTypeErrorsResult, RenameResult, SetExportResult } from "../operations/types.js";
import { tsDeleteFile } from "./delete-file/delete-file.js";
import { tsExtractFunction } from "./extract-function/extract-function.js";
import { tsMoveDirectory } from "./move-directory/move-directory.js";
import { tsMoveFile } from "./move-file/move-file.js";
import { tsMoveSymbol } from "./move-symbol/move-symbol.js";
import { ProjectHost } from "./project/project-host.js";
import { tsRename } from "./rename/rename.js";
import { tsSetExport } from "./set-export/set-export.js";
import { tsGetTypeErrors } from "./type-errors/type-errors.js";

/**
 * The `Engine` the daemon serves. Queries and cache upkeep go to the `ProjectHost`;
 * each action is a function in its own module that takes that host.
 */
export class TsMorphEngine implements Engine {
  private readonly host: ProjectHost;

  constructor(workspaceRoot = "") {
    this.host = new ProjectHost(workspaceRoot);
  }

  resolveOffset(file: string, line: number, col: number): number {
    return this.host.resolveOffset(file, line, col);
  }

  getReferencesAtPosition(file: string, offset: number): Promise<SpanLocation[] | null> {
    return this.host.getReferencesAtPosition(file, offset);
  }

  getDefinitionAtPosition(file: string, offset: number): Promise<DefinitionLocation[] | null> {
    return this.host.getDefinitionAtPosition(file, offset);
  }

  getFileReferences(file: string): Promise<SpanLocation[] | null> {
    return this.host.getFileReferences(file);
  }

  readFile(filePath: string): string {
    return this.host.readFile(filePath);
  }

  /** See `ProjectHost.refreshFile`; the watcher calls this on `change` events. */
  refreshFile(filePath: string): void {
    this.host.refreshFile(filePath);
  }

  /** See `ProjectHost.refreshWrittenFile`; the daemon calls this after its own writes. */
  refreshWrittenFile(filePath: string): void {
    this.host.refreshWrittenFile(filePath);
  }

  /** See `ProjectHost.evictDiagnosticParse`. */
  evictDiagnosticParse(filePath: string): void {
    this.host.evictDiagnosticParse(filePath);
  }

  /** See `ProjectHost.evictAllDiagnosticParses`. */
  evictAllDiagnosticParses(): void {
    this.host.evictAllDiagnosticParses();
  }

  /**
   * Full delete workflow: delegates to `tsDeleteFile` which handles importer
   * removal, physical deletion, and project cache invalidation.
   */
  async deleteFile(targetFile: string, scope: WorkspaceScope): Promise<DeleteFileActionResult> {
    return tsDeleteFile(this.host, targetFile, scope);
  }

  /**
   * Full moveFile workflow: delegates to `tsMoveFile` which handles import
   * rewriting, physical move, project graph update, and fallback importer scan.
   */
  async moveFile(
    oldPath: string,
    newPath: string,
    scope: WorkspaceScope,
  ): Promise<MoveFileActionResult> {
    return tsMoveFile(this.host, oldPath, newPath, scope);
  }

  /**
   * Returns type errors for a single file or the whole project. Delegates to
   * the standalone `tsGetTypeErrors` action which handles both single-file and
   * project-wide modes.
   */
  async getTypeErrors(
    file: string | undefined,
    scope: WorkspaceScope,
    tsConfigPath?: string,
  ): Promise<GetTypeErrorsResult> {
    return tsGetTypeErrors(this.host, file, scope, tsConfigPath ?? null);
  }

  /**
   * Move a named export from `sourceFile` to `destFile`, updating all importers
   * within the workspace boundary defined by `scope`.
   *
   * Performs: symbol lookup, destination prep, importer snapshot, AST surgery,
   * import rewriting, dirty-file tracking, and file saving. Calls
   * `invalidateProject` internally after saving.
   */
  async moveSymbol(
    sourceFile: string,
    symbolName: string,
    destFile: string,
    scope: WorkspaceScope,
    options?: { force?: boolean },
  ): Promise<void> {
    await tsMoveSymbol(this.host, sourceFile, symbolName, destFile, scope, options);
  }

  /**
   * Full moveDirectory workflow: rewrite imports for all source files
   * atomically, physically move the entire directory tree (source and
   * non-source files), and record all moved files into scope.
   */
  async moveDirectory(
    oldPath: string,
    newPath: string,
    scope: WorkspaceScope,
  ): Promise<{ filesMoved: string[] }> {
    return tsMoveDirectory(this.host, oldPath, newPath, scope);
  }

  /**
   * Full rename workflow: delegates to `tsRename` which resolves the symbol,
   * collects rename locations from the TS language service, and applies edits
   * within the workspace boundary.
   */
  async rename(
    file: string,
    line: number,
    col: number,
    newName: string,
    scope: WorkspaceScope,
  ): Promise<RenameResult> {
    return tsRename(this.host, file, line, col, newName, scope);
  }

  /**
   * Add or remove the `export` keyword on a top-level declaration: delegates to
   * `tsSetExport`, which resolves the declaration, guards the remove direction
   * against outside references, and writes through `scope`.
   */
  async setExport(
    file: string,
    symbolName: string,
    exported: boolean,
    scope: WorkspaceScope,
  ): Promise<SetExportResult> {
    return tsSetExport(this.host, file, symbolName, exported, scope);
  }

  /**
   * Full extractFunction workflow: delegates to `tsExtractFunction` which
   * computes extraction edits via the TypeScript language service, substitutes
   * the caller-provided name, writes the result, and returns function metadata.
   */
  async extractFunction(
    file: string,
    startLine: number,
    startCol: number,
    endLine: number,
    endCol: number,
    functionName: string,
    scope: WorkspaceScope,
  ): Promise<ExtractFunctionResult> {
    return tsExtractFunction(
      this.host,
      file,
      startLine,
      startCol,
      endLine,
      endCol,
      functionName,
      scope,
    );
  }
}
