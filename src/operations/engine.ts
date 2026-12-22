import type { WorkspaceScope } from "../domain/workspace-scope.js";
import type { GetTypeErrorsResult, RenameResult, SetExportResult } from "./types.js";

export interface ExtractFunctionResult {
  filesModified: string[];
  filesSkipped: string[];
  functionName: string;
  parameterCount: number;
}

export interface SpanLocation {
  fileName: string;
  textSpan: { start: number; length: number };
}

export interface DefinitionLocation extends SpanLocation {
  name: string;
}

export interface FileTextEdit {
  fileName: string;
  textChanges: { span: { start: number; length: number }; newText: string }[];
}

export interface Engine {
  resolveOffset(file: string, line: number, col: number): number;

  getReferencesAtPosition(file: string, offset: number): Promise<SpanLocation[] | null>;

  getDefinitionAtPosition(file: string, offset: number): Promise<DefinitionLocation[] | null>;

  getFileReferences(file: string): Promise<SpanLocation[] | null>;

  readFile(path: string): string;

  rename(
    file: string,
    line: number,
    col: number,
    newName: string,
    scope: WorkspaceScope,
  ): Promise<RenameResult>;

  moveFile(oldPath: string, newPath: string, scope: WorkspaceScope): Promise<void>;

  moveSymbol(
    sourceFile: string,
    symbolName: string,
    destFile: string,
    scope: WorkspaceScope,
    options?: { force?: boolean },
  ): Promise<void>;

  moveDirectory(
    oldPath: string,
    newPath: string,
    scope: WorkspaceScope,
  ): Promise<{ filesMoved: string[] }>;

  deleteFile(targetFile: string, scope: WorkspaceScope): Promise<DeleteFileActionResult>;

  getTypeErrors(
    file: string | undefined,
    scope: WorkspaceScope,
    tsConfigPath?: string,
  ): Promise<GetTypeErrorsResult>;

  refreshFile(path: string): void;

  setExport(
    file: string,
    symbolName: string,
    exported: boolean,
    scope: WorkspaceScope,
  ): Promise<SetExportResult>;

  extractFunction(
    file: string,
    startLine: number,
    startCol: number,
    endLine: number,
    endCol: number,
    functionName: string,
    scope: WorkspaceScope,
  ): Promise<ExtractFunctionResult>;
}

export interface DeleteFileActionResult {
  importRefsRemoved: number;
}
