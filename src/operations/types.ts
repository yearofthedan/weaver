export interface NameMatchSample {
  file: string;
  line: number;
  col: number;
  name: string;
  kind: string;
}

export interface RenameResult {
  filesModified: string[];
  filesSkipped: string[];
  symbolName: string;
  newName: string;
  locationCount: number;
  nameMatches: NameMatchSample[];
}

export interface MoveResult {
  filesModified: string[];
  filesSkipped: string[];
  oldPath: string;
  newPath: string;
}

export interface MoveSymbolResult {
  filesModified: string[];
  filesSkipped: string[];
  symbolName: string;
  sourceFile: string;
  destFile: string;
}

export interface SetExportResult {
  filesModified: string[];
  filesSkipped: string[];
  symbolName: string;
}

export interface Reference {
  file: string;
  line: number;
  col: number;
  length: number;
}

export interface FindReferencesResult {
  symbolName: string;
  references: Reference[];
}

export interface FindImportersResult {
  fileName: string;
  references: Reference[];
}

export interface Definition {
  file: string;
  line: number;
  col: number;
  length: number;
}

export interface GetDefinitionResult {
  symbolName: string;
  definitions: Definition[];
}

export interface SearchMatch {
  file: string;
  line: number;
  col: number;
  matchText: string;
  surroundingText?: string;
}

export interface SearchTextResult {
  matches: SearchMatch[];
  truncated: boolean;
  filesSkipped: string[];
}

export interface TextEdit {
  file: string;
  line: number;
  col: number;
  oldText: string;
  newText: string;
}

export interface ReplaceTextResult {
  filesModified: string[];
  replacementCount: number;
}

export interface MoveDirectoryResult {
  filesMoved: string[];
  filesModified: string[];
  filesSkipped: string[];
  oldPath: string;
  newPath: string;
}

export interface DeleteFileResult {
  deletedFile: string;
  filesModified: string[];
  filesSkipped: string[];
  importRefsRemoved: number;
}

export interface TypeDiagnostic {
  file: string;
  line: number;
  col: number;
  code: number;
  message: string;
}

export const MAX_DIAGNOSTICS = 100;

export interface GetTypeErrorsResult {
  diagnostics: TypeDiagnostic[];
  errorCount: number;
  truncated: boolean;
  checked?: { files: number; tsconfig: string | null };
  unchecked?: { files: number; reason: string; otherConfigs: string[] };
}

export interface PostWriteDiagnostics {
  typeErrors: TypeDiagnostic[];
  typeErrorCount: number;
  typeErrorsTruncated: boolean;
}
