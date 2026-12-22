import type { WorkspaceScope } from "../domain/workspace-scope.js";
import type {
  DefinitionLocation,
  DeleteFileActionResult,
  Engine,
  ExtractFunctionResult,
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

  refreshFile(filePath: string): void {
    this.host.refreshFile(filePath);
  }

  refreshWrittenFile(filePath: string): void {
    this.host.refreshWrittenFile(filePath);
  }

  evictDiagnosticParse(filePath: string): void {
    this.host.evictDiagnosticParse(filePath);
  }

  evictAllDiagnosticParses(): void {
    this.host.evictAllDiagnosticParses();
  }

  async deleteFile(targetFile: string, scope: WorkspaceScope): Promise<DeleteFileActionResult> {
    return tsDeleteFile(this.host, targetFile, scope);
  }

  async moveFile(oldPath: string, newPath: string, scope: WorkspaceScope): Promise<void> {
    await tsMoveFile(this.host, oldPath, newPath, scope);
  }

  async getTypeErrors(
    file: string | undefined,
    scope: WorkspaceScope,
    tsConfigPath?: string,
  ): Promise<GetTypeErrorsResult> {
    return tsGetTypeErrors(this.host, file, scope, tsConfigPath ?? null);
  }

  async moveSymbol(
    sourceFile: string,
    symbolName: string,
    destFile: string,
    scope: WorkspaceScope,
    options?: { force?: boolean },
  ): Promise<void> {
    await tsMoveSymbol(this.host, sourceFile, symbolName, destFile, scope, options);
  }

  async moveDirectory(
    oldPath: string,
    newPath: string,
    scope: WorkspaceScope,
  ): Promise<{ filesMoved: string[] }> {
    return tsMoveDirectory(this.host, oldPath, newPath, scope);
  }

  async rename(
    file: string,
    line: number,
    col: number,
    newName: string,
    scope: WorkspaceScope,
  ): Promise<RenameResult> {
    return tsRename(this.host, file, line, col, newName, scope);
  }

  async setExport(
    file: string,
    symbolName: string,
    exported: boolean,
    scope: WorkspaceScope,
  ): Promise<SetExportResult> {
    return tsSetExport(this.host, file, symbolName, exported, scope);
  }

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
