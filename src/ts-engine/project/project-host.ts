import * as fs from "node:fs";
import * as path from "node:path";
import { Project } from "ts-morph";
import type ts from "typescript";
import { EngineError } from "../../domain/errors.js";
import type { DefinitionLocation, SpanLocation } from "../../operations/engine.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkFiles } from "../../utils/file-walk.js";
import { findTsConfig, findTsConfigForFile, tsConfigCacheKey } from "../../utils/ts-project.js";
import { type DiagnosticService, DiagnosticServiceCache } from "./diagnostic-service.js";
import {
  type ConfigParseCache,
  findTsConfigsForFile,
  type TsConfigCandidate,
} from "./ts-config-candidates.js";

export class ProjectHost {
  private projectEntries = new Map<string, Project>();
  private diagnosticServices = new DiagnosticServiceCache();
  private candidateCache = new Map<string, TsConfigCandidate[]>();
  private configParses: ConfigParseCache = new Map();
  private workspaceRoot: string;

  constructor(workspaceRoot = "") {
    this.workspaceRoot = workspaceRoot;
  }

  private addWorkspaceFiles(project: Project): void {
    if (!this.workspaceRoot) return;
    for (const file of walkFiles(this.workspaceRoot, [...TS_EXTENSIONS])) {
      project.addSourceFileAtPath(file);
    }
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

  private loadProject(tsConfigPath: string | null): Project {
    const cacheKey = tsConfigCacheKey(tsConfigPath);
    let project = this.projectEntries.get(cacheKey);
    if (!project) {
      project = tsConfigPath
        ? new Project({ tsConfigFilePath: tsConfigPath, skipAddingFilesFromTsConfig: false })
        : new Project({ useInMemoryFileSystem: false });
      this.addWorkspaceFiles(project);
      this.projectEntries.set(cacheKey, project);
    }
    return project;
  }

  private getProject(filePath: string): Project {
    return this.loadProject(findTsConfigForFile(filePath));
  }

  getProjectForFile(filePath: string): Project {
    return this.getProject(filePath);
  }

  getProjectForDirectory(dirPath: string): Project {
    return this.loadProject(findTsConfig(dirPath));
  }

  invalidateProject(filePath: string): void {
    const tsConfigPath = findTsConfigForFile(filePath);
    this.projectEntries.delete(tsConfigCacheKey(tsConfigPath));
    this.diagnosticServices.invalidate(tsConfigPath);
    this.candidateCache.clear();
    this.configParses.clear();
  }

  getCachedProjectForFile(filePath: string): import("ts-morph").Project | undefined {
    return this.projectEntries.get(tsConfigCacheKey(findTsConfigForFile(filePath)));
  }

  getLanguageServiceForFile(filePath: string): ts.LanguageService {
    return this.ensureProject(filePath).languageService;
  }

  getDiagnosticServiceForFile(filePath: string): DiagnosticService | null {
    const resolved = path.resolve(filePath);
    const candidates = this.candidatesFor(resolved);
    const named = candidates.find((candidate) => candidate.fileNames.includes(resolved));
    if (named) return this.loadDiagnosticService(named);
    // shortcut: an uncovered file builds a program for every candidate, 1.4-3.3 s and up to ~600 MB cold on a 19-reference monorepo, once per engine and again after any file is added or removed because the watcher drops the engine 200 ms later; resolve imports through ts.resolveModuleName once that cost shows.
    for (const candidate of candidates) {
      const service = this.loadDiagnosticService(candidate);
      if (service.getProgram().getSourceFile(resolved)) return service;
    }
    return null;
  }

  private candidatesFor(filePath: string): TsConfigCandidate[] {
    const dir = path.dirname(filePath);
    let candidates = this.candidateCache.get(dir);
    if (!candidates) {
      candidates = findTsConfigsForFile(filePath, this.configParses);
      this.candidateCache.set(dir, candidates);
    }
    return candidates;
  }

  private loadDiagnosticService(candidate: TsConfigCandidate): DiagnosticService {
    return this.diagnosticServices.get(candidate.path, () => ({
      compilerOptions: candidate.options,
      rootNames: candidate.fileNames,
    }));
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
    this.diagnosticServices.evictFile(filePath);
    this.candidateCache.clear();
    this.configParses.clear();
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
}
