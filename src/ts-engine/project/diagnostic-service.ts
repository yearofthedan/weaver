import * as path from "node:path";
import ts from "typescript";
import type { FileSystem } from "../../ports/filesystem.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";
import { tsConfigCacheKey } from "../../utils/ts-project.js";

export interface DiagnosticService {
  getSemanticDiagnostics(fileName: string): ts.Diagnostic[];
  getProgram(): ts.Program;
}

function buildCompilerHost(
  tsConfigPath: string | null,
  fs: FileSystem,
  parsed: Map<string, ts.SourceFile>,
  missing: Set<string>,
): ts.CompilerHost {
  const tolerantFs = tolerantFileSystemHost(fs, missing);
  return {
    getSourceFile: (fileName, languageVersionOrOptions) => {
      const cached = parsed.get(fileName);
      if (cached) return cached;
      const content = tolerantFs.readFile(fileName);
      if (content === undefined) return undefined;
      // workaround: ts-morph 28.0.0's DocumentRegistry drops impliedNodeFormat, so this host parses with the compiler's own options; remove when ts-morph passes CreateSourceFileOptions.
      const sourceFile = ts.createSourceFile(fileName, content, languageVersionOrOptions, true);
      parsed.set(fileName, sourceFile);
      return sourceFile;
    },
    getDefaultLibFileName: ts.getDefaultLibFilePath,
    writeFile: () => {},
    getCurrentDirectory: () => (tsConfigPath ? path.dirname(tsConfigPath) : process.cwd()),
    getCanonicalFileName: (fileName) => fileName,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    ...tolerantFs,
  };
}

function tolerantFileSystemHost(
  fs: FileSystem,
  missing: Set<string>,
): Pick<
  ts.CompilerHost,
  "readFile" | "fileExists" | "directoryExists" | "getDirectories" | "realpath"
> {
  const recordMiss = (path: string, found: boolean): boolean => {
    if (!found) missing.add(path);
    return found;
  };
  return {
    readFile: (fileName) => {
      try {
        return fs.readFile(fileName);
      } catch {
        missing.add(fileName);
        return undefined;
      }
    },
    fileExists: (fileName) => {
      try {
        return recordMiss(fileName, fs.exists(fileName));
      } catch {
        return recordMiss(fileName, false);
      }
    },
    directoryExists: (dirPath) => {
      try {
        return recordMiss(dirPath, fs.exists(dirPath) && fs.stat(dirPath).isDirectory());
      } catch {
        return recordMiss(dirPath, false);
      }
    },
    getDirectories: (dirPath) => {
      try {
        return fs
          .readdir(dirPath)
          .filter((entry) => entry.isDirectory())
          .map((entry) => entry.name);
      } catch {
        return [];
      }
    },
    realpath: (fileName) => {
      try {
        return fs.realpath(fileName);
      } catch {
        return fileName;
      }
    },
  };
}

function createDiagnosticService(
  compilerOptions: ts.CompilerOptions,
  rootNames: string[],
  host: ts.CompilerHost,
): DiagnosticService {
  let program: ts.Program | undefined;

  const getProgram = (): ts.Program => {
    if (!program) {
      program = ts.createProgram({
        rootNames,
        options: compilerOptions,
        host,
      });
    }
    return program;
  };

  return {
    getProgram,
    getSemanticDiagnostics: (fileName) => {
      const prog = getProgram();
      const sourceFile = prog.getSourceFile(fileName);
      if (!sourceFile) {
        throw new Error(`Could not find source file: '${fileName}'.`);
      }
      return [...prog.getSemanticDiagnostics(sourceFile)];
    },
  };
}

export interface DiagnosticProjectSource {
  compilerOptions: ts.CompilerOptions;
  rootNames: string[];
  fs?: FileSystem;
}

export class DiagnosticServiceCache {
  private entries = new Map<
    string,
    {
      projectKey: string;
      optionsKey: string;
      parsed: Map<string, ts.SourceFile>;
      missing: Set<string>;
      service?: DiagnosticService;
    }
  >();

  get(tsConfigPath: string | null, load: () => DiagnosticProjectSource): DiagnosticService {
    const key = tsConfigCacheKey(tsConfigPath);
    const { compilerOptions, rootNames, fs = new NodeFileSystem() } = load();
    const optionsKey = JSON.stringify(compilerOptions);
    const projectKey = JSON.stringify([compilerOptions, rootNames]);
    const previous = this.entries.get(key);
    let entry = previous?.projectKey === projectKey ? previous : undefined;
    if (!entry) {
      const parsed = previous?.optionsKey === optionsKey ? previous.parsed : new Map();
      entry = { projectKey, optionsKey, parsed, missing: new Set() };
      this.entries.set(key, entry);
    }
    if (!entry.service) {
      entry.missing.clear();
      entry.service = createDiagnosticService(
        compilerOptions,
        rootNames,
        buildCompilerHost(tsConfigPath, fs, entry.parsed, entry.missing),
      );
    }
    return entry.service;
  }

  invalidate(tsConfigPath: string | null): void {
    this.entries.delete(tsConfigCacheKey(tsConfigPath));
  }

  evictFile(filePath: string): void {
    for (const entry of this.entries.values()) {
      if (entry.parsed.delete(filePath) || lookupMissed(entry.missing, filePath)) {
        entry.service = undefined;
      }
    }
  }

  evictAll(): void {
    this.entries.clear();
  }
}

function lookupMissed(missing: Set<string>, filePath: string): boolean {
  for (let current = filePath; ; current = path.dirname(current)) {
    if (missing.has(current)) return true;
    if (path.dirname(current) === current) return false;
  }
}
