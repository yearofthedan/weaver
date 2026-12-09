import * as fs from "node:fs";
import { Project } from "ts-morph";
import type ts from "typescript";
import { EngineError } from "../../domain/errors.js";
import type { DefinitionLocation, SpanLocation } from "../../operations/engine.js";
import { TS_EXTENSIONS } from "../../utils/extensions.js";
import { walkFiles } from "../../utils/file-walk.js";
import { findTsConfig, findTsConfigForFile, tsConfigCacheKey } from "../../utils/ts-project.js";
import { type DiagnosticService, DiagnosticServiceCache } from "./diagnostic-service.js";

/** A cached project together with its seed — see `typeCheckedFiles` for the seed's contract. */
interface ProjectEntry {
  project: Project;
  seed: Set<string>;
}

/**
 * The per-tsconfig ts-morph projects and diagnostic services behind `TsMorphEngine`,
 * with the language-service queries that read them. Actions take this rather than
 * the engine, so they depend on the cache and not on each other.
 */
export class ProjectHost {
  private projectEntries = new Map<string, ProjectEntry>();
  private diagnosticServices = new DiagnosticServiceCache();
  private workspaceRoot: string;

  constructor(workspaceRoot = "") {
    this.workspaceRoot = workspaceRoot;
  }

  /**
   * Adds every workspace TS/JS file to `project` so cross-file operations
   * (rename, find-references) reach files the tsconfig excludes. Returns
   * `project`'s file set from *before* this addition — the seed
   * `typeCheckedFiles` closes over module resolution.
   */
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

  /** Loads (or returns the cached) project entry for `tsConfigPath`, creating one if needed. */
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

  /** For operations that need direct AST access (e.g. moveSymbol). */
  getProjectForFile(filePath: string): Project {
    return this.getProject(filePath);
  }

  /**
   * Get the project covering the given workspace directory.
   * Unlike `getProjectForFile`, starts the tsconfig search from `dirPath` itself
   * rather than from its parent — correct when the caller has a directory, not a file.
   */
  getProjectForDirectory(dirPath: string): Project {
    return this.loadProjectEntry(findTsConfig(dirPath)).project;
  }

  invalidateProject(filePath: string): void {
    const tsConfigPath = findTsConfigForFile(filePath);
    this.projectEntries.delete(tsConfigCacheKey(tsConfigPath));
    this.diagnosticServices.invalidate(tsConfigPath);
  }

  /**
   * Returns the cached project for the tsconfig that covers `filePath`, or
   * `undefined` if the project has not been loaded yet. Does not create a
   * new project — use `getProject` for that.
   */
  getCachedProjectForFile(filePath: string): import("ts-morph").Project | undefined {
    return this.projectEntries.get(tsConfigCacheKey(findTsConfigForFile(filePath)))?.project;
  }

  /**
   * Ensures `filePath` is in the project, then returns the raw TypeScript
   * language service. Callers get compiler access without holding a `Project`
   * reference — no ts-morph coupling at the call site.
   */
  getLanguageServiceForFile(filePath: string): ts.LanguageService {
    return this.ensureProject(filePath).languageService;
  }

  /**
   * Loads (or returns the cached) diagnostic service for `tsConfigPath` — a
   * program built from the host `typescript`, not ts-morph's. `compilerOptions`
   * and the root file list come from the already-loaded ts-morph project
   * entry: tsconfig resolution is not what ts-morph gets wrong, so there is
   * no need to parse it a second time.
   */
  private loadDiagnosticServiceEntry(tsConfigPath: string | null): DiagnosticService {
    return this.diagnosticServices.get(tsConfigPath, () => {
      const projectEntry = this.loadProjectEntry(tsConfigPath);
      return {
        compilerOptions: projectEntry.project.getCompilerOptions(),
        rootNames: projectEntry.project.getSourceFiles().map((sf) => sf.getFilePath() as string),
      };
    });
  }

  /**
   * The diagnostic service for a tsconfig the caller already has — `null` for
   * the no-tsconfig project. Backed by a host-TypeScript program rather than
   * ts-morph's; see `diagnostic-service.ts` for why ts-morph's own diagnostics
   * are unreliable under `module: NodeNext`.
   */
  getDiagnosticServiceForConfig(tsConfigPath: string | null): DiagnosticService {
    return this.loadDiagnosticServiceEntry(tsConfigPath);
  }

  /**
   * Same as `getDiagnosticServiceForConfig`, but for a single file whose
   * tsconfig is discovered from its own path — and, like `ensureProject` on
   * the ts-morph side, adds the file to the service's file set when the
   * tsconfig doesn't already cover it. Without this, a single-file check on
   * a file the tsconfig excludes would silently see zero script files and
   * report a clean result no matter what the file contains.
   */
  getDiagnosticServiceForFile(filePath: string): DiagnosticService {
    const service = this.loadDiagnosticServiceEntry(findTsConfigForFile(filePath));
    service.addScriptFile(filePath);
    return service;
  }

  /** Public accessor for the seed `addWorkspaceFiles` computed — `null` when there's no tsconfig. */
  getSeedFilePaths(workspace: string): string[] | null {
    return this.getSeedFilePathsForConfig(findTsConfig(workspace));
  }

  /** Same as `getSeedFilePaths`, but for an explicit tsconfig path rather than a directory to discover one from. */
  getSeedFilePathsForConfig(tsConfigPath: string | null): string[] | null {
    if (tsConfigPath === null) return null;
    return [...this.loadProjectEntry(tsConfigPath).seed];
  }

  /**
   * Returns metadata for a named top-level function declaration in `filePath`,
   * or `undefined` if no such function exists. Ensures the source file is
   * loaded from disk so callers that have just written edits see the current state.
   */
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

  /**
   * Refresh a single source file from disk without rebuilding the whole project.
   * Called by the watcher on `change` events (cheaper than full invalidation) and
   * satisfies the `Engine` interface's post-write freshness guarantee — a no-op
   * when the file isn't tracked yet, since the next lookup adds it from disk anyway.
   */
  refreshFile(filePath: string): void {
    this.refreshWrittenFile(filePath);
    this.diagnosticServices.refreshFile(findTsConfigForFile(filePath), filePath);
  }

  /**
   * Re-read `filePath` into the cached project, leaving the diagnostic cache alone.
   * The write path needs only this half: the diagnostic parse was already evicted as
   * the write landed, and a second eviction would discard the program the post-write
   * check had just rebuilt from disk.
   */
  refreshWrittenFile(filePath: string): void {
    this.getCachedProjectForFile(filePath)?.getSourceFile(filePath)?.refreshFromFileSystemSync();
  }

  /**
   * Drops `filePath`'s retained diagnostic parse, so the next check reads it
   * from disk. Unlike `refreshFile` this leaves ts-morph's own source file
   * alone: it is called while an operation is mid-write, and
   * `refreshFromFileSystemSync` would replace a node tree the caller may still
   * hold references into.
   */
  evictDiagnosticParse(filePath: string): void {
    this.diagnosticServices.evictFile(filePath);
  }

  /**
   * Drops every diagnostic service and parse across all tsconfigs, so the next
   * diagnostic check rebuilds from disk. Ts-morph projects are left untouched.
   */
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

  notifyFileWritten(_path: string, _content: string): void {
    // ts-morph reads from disk; no in-memory cache to update.
  }
}
