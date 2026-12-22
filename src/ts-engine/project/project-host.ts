import * as fs from "node:fs";
import { Project } from "ts-morph";
import type ts from "typescript";
import { EngineError } from "../../domain/errors.js";
import type { DefinitionLocation, SpanLocation } from "../../operations/engine.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkFiles } from "../../utils/file-walk.js";
import { findTsConfig, findTsConfigForFile, tsConfigCacheKey } from "../../utils/ts-project.js";
import { type DiagnosticService, DiagnosticServiceCache } from "./diagnostic-service.js";

interface ProjectEntry {
  project: Project;
  seed: Set<string>;
}

export class ProjectHost {
  private projectEntries = new Map<string, ProjectEntry>();
  private diagnosticServices = new DiagnosticServiceCache();
  private workspaceRoot: string;

  constructor(workspaceRoot = "") {
    this.workspaceRoot = workspaceRoot;
  }

  private addWorkspaceFiles(project: Project): Set<string> {
    const seed = new Set(project.getSourceFiles().map((sf) => sf.getFilePath() as string));
    if (!this.workspaceRoot) return seed;
    for (const file of walkFiles(this.workspaceRoot, [...TS_EXTENSIONS])) {
      if (!seed.has(file)) {
        project.addSourceFileAtPath(file);
      }
    }
    return seed;
  }

  private ensureProject(filePath: string): {
    project: Project;
    languageService: ts.LanguageService;
    sourceFile: import("ts-morph").SourceFile;
  } {
    const project = this.getProject(filePath);
    const sourceFile = project.getSourceFile(filePath) ?? project.addSourceFileAtPath(filePath);
    return { project, languageService: project.getLanguageService().compilerObject, sourceFile };
  }

  private loadProjectEntry(tsConfigPath: string | null): ProjectEntry {
    const cacheKey = tsConfigCacheKey(tsConfigPath);
    let entry = this.projectEntries.get(cacheKey);
    if (!entry) {
      const project = tsConfigPath
        ? new Project({ tsConfigFilePath: tsConfigPath, skipAddingFilesFromTsConfig: false })
        : new Project({ useInMemoryFileSystem: false });
      const seed = this.addWorkspaceFiles(project);
      entry = { project, seed };
      this.projectEntries.set(cacheKey, entry);
    }
    return entry;
  }

  private getProject(filePath: string): Project {
    return this.loadProjectEntry(findTsConfigForFile(filePath)).project;
  }

  getProjectForFile(filePath: string): Project {
    return this.getProject(filePath);
  }

  getProjectForDirectory(dirPath: string): Project {
    return this.loadProjectEntry(findTsConfig(dirPath)).project;
  }

  invalidateProject(filePath: string): void {
    const tsConfigPath = findTsConfigForFile(filePath);
    this.projectEntries.delete(tsConfigCacheKey(tsConfigPath));
    this.diagnosticServices.invalidate(tsConfigPath);
  }

  getCachedProjectForFile(filePath: string): import("ts-morph").Project | undefined {
    return this.projectEntries.get(tsConfigCacheKey(findTsConfigForFile(filePath)))?.project;
  }

  getLanguageServiceForFile(filePath: string): ts.LanguageService {
    return this.ensureProject(filePath).languageService;
  }

  private loadDiagnosticServiceEntry(tsConfigPath: string | null): DiagnosticService {
    return this.diagnosticServices.get(tsConfigPath, () => {
      const projectEntry = this.loadProjectEntry(tsConfigPath);
      return {
        compilerOptions: projectEntry.project.getCompilerOptions(),
        rootNames: projectEntry.project.getSourceFiles().map((sf) => sf.getFilePath() as string),
      };
    });
  }

  getDiagnosticServiceForConfig(tsConfigPath: string | null): DiagnosticService {
    return this.loadDiagnosticServiceEntry(tsConfigPath);
  }

  getDiagnosticServiceForFile(filePath: string): DiagnosticService {
    const service = this.loadDiagnosticServiceEntry(findTsConfigForFile(filePath));
    service.addScriptFile(filePath);
    return service;
  }

  getSeedFilePaths(workspace: string): string[] | null {
    return this.getSeedFilePathsForConfig(findTsConfig(workspace));
  }

  getSeedFilePathsForConfig(tsConfigPath: string | null): string[] | null {
    if (tsConfigPath === null) return null;
    return [...this.loadProjectEntry(tsConfigPath).seed];
  }

  getFunction(
    filePath: string,
    functionName: string,
  ): { name: string; parameters: Array<{ name: string }> } | undefined {
    const { sourceFile: sf } = this.ensureProject(filePath);
    const fn = sf.getFunction(functionName);
    if (!fn) return undefined;
    return {
      name: fn.getName() as string,
      parameters: fn.getParameters().map((p) => ({ name: p.getName() })),
    };
  }

  refreshFile(filePath: string): void {
    this.refreshWrittenFile(filePath);
    this.diagnosticServices.refreshFile(findTsConfigForFile(filePath), filePath);
  }

  refreshWrittenFile(filePath: string): void {
    this.getCachedProjectForFile(filePath)?.getSourceFile(filePath)?.refreshFromFileSystemSync();
  }

  evictDiagnosticParse(filePath: string): void {
    this.diagnosticServices.evictFile(filePath);
  }

  evictAllDiagnosticParses(): void {
    this.diagnosticServices.evictAll();
  }

  resolveOffset(file: string, line: number, col: number): number {
    const { sourceFile } = this.ensureProject(file);
    try {
      return sourceFile.compilerNode.getPositionOfLineAndCharacter(line - 1, col - 1);
    } catch {
      throw new EngineError(`No symbol at line ${line}, col ${col} in ${file}`, "SYMBOL_NOT_FOUND");
    }
  }

  async getRenameLocations(file: string, offset: number): Promise<SpanLocation[] | null> {
    const { languageService: ls, sourceFile } = this.ensureProject(file);
    const resolvedPath = sourceFile.getFilePath();
    const renameInfo = ls.getRenameInfo(resolvedPath, offset, { allowRenameOfImportPath: false });
    if (!renameInfo.canRename) {
      throw new EngineError(
        renameInfo.localizedErrorMessage ?? "Symbol cannot be renamed",
        "RENAME_NOT_ALLOWED",
      );
    }

    const locs = ls.findRenameLocations(resolvedPath, offset, false, false, {
      allowRenameOfImportPath: false,
    });
    if (!locs || locs.length === 0) return null;

    return locs.map((loc) => ({
      fileName: loc.fileName,
      textSpan: { start: loc.textSpan.start, length: loc.textSpan.length },
    }));
  }

  async getReferencesAtPosition(file: string, offset: number): Promise<SpanLocation[] | null> {
    const { languageService: ls, sourceFile } = this.ensureProject(file);
    const resolvedPath = sourceFile.getFilePath();
    const refs = ls.getReferencesAtPosition(resolvedPath, offset);
    if (!refs || refs.length === 0) return null;

    return refs.map((ref) => ({
      fileName: ref.fileName,
      textSpan: { start: ref.textSpan.start, length: ref.textSpan.length },
    }));
  }

  async getFileReferences(file: string): Promise<SpanLocation[] | null> {
    const { languageService: ls, sourceFile } = this.ensureProject(file);
    const refs = ls.getFileReferences(sourceFile.getFilePath());
    if (!refs || refs.length === 0) return null;
    return refs.map((ref) => ({
      fileName: ref.fileName,
      textSpan: { start: ref.textSpan.start, length: ref.textSpan.length },
    }));
  }

  async getDefinitionAtPosition(
    file: string,
    offset: number,
  ): Promise<DefinitionLocation[] | null> {
    const { languageService: ls, sourceFile } = this.ensureProject(file);
    const resolvedPath = sourceFile.getFilePath();
    const defs = ls.getDefinitionAtPosition(resolvedPath, offset);
    if (!defs || defs.length === 0) return null;

    return defs.map((def) => ({
      fileName: def.fileName,
      textSpan: { start: def.textSpan.start, length: def.textSpan.length },
      name: def.name,
    }));
  }

  readFile(filePath: string): string {
    return fs.readFileSync(filePath, "utf8");
  }

  notifyFileWritten(_path: string, _content: string): void {}
}
