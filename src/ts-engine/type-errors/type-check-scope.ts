import * as path from "node:path";
import type ts from "typescript";
import type { FileSystem } from "../../ports/filesystem.js";
import { NodeFileSystem } from "../../ports/node-filesystem.js";

// workaround: typescript 6.0.3 keeps SourceFile.imports and Program.getResolvedModule out of its public types; remove when both are public.
interface SourceFileWithImports extends ts.SourceFile {
  readonly imports: readonly ts.StringLiteralLike[];
}

interface ProgramWithResolvedModule extends ts.Program {
  getResolvedModule(
    containingFile: ts.SourceFile,
    moduleName: string,
    mode: ts.ResolutionMode,
  ): { resolvedModule?: ts.ResolvedModuleFull } | undefined;
}

function closeOverImports(roots: Iterable<string>, program: ts.Program): Set<string> {
  const resolvingProgram = program as ProgramWithResolvedModule;
  const closed = new Set<string>();
  const pending = [...roots];
  while (pending.length > 0) {
    // biome-ignore lint/style/noNonNullAssertion: guarded by the length check above
    const filePath = pending.pop()!;
    if (closed.has(filePath)) continue;
    closed.add(filePath);
    const sourceFile = program.getSourceFile(filePath) as SourceFileWithImports | undefined;
    if (!sourceFile) continue;
    for (const specifier of sourceFile.imports) {
      const mode = program.getModeForUsageLocation(sourceFile, specifier);
      const resolvedFileName = resolvingProgram.getResolvedModule(sourceFile, specifier.text, mode)
        ?.resolvedModule?.resolvedFileName;
      if (resolvedFileName !== undefined && !closed.has(resolvedFileName)) {
        pending.push(resolvedFileName);
      }
    }
  }
  return closed;
}

export function typeCheckedFiles(
  seedFiles: Iterable<string> | null,
  walkedFiles: Iterable<string>,
  program: ts.Program,
): Set<string> {
  return seedFiles === null ? new Set(walkedFiles) : closeOverImports(seedFiles, program);
}

const MAX_OTHER_CONFIGS = 10;
const defaultFs = new NodeFileSystem();

export interface CheckedScope {
  checked: { files: number; tsconfig: string | null };
  unchecked: { files: number; reason: string; otherConfigs: string[] };
}

function isOwnWorkspaceFile(filePath: string, workspaceRoot: string): boolean {
  const relative = path.relative(path.resolve(workspaceRoot), path.resolve(filePath));
  const underRoot = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
  return underRoot && !filePath.includes("/node_modules/");
}

function findOtherConfigs(
  workspaceRoot: string,
  usedConfigPath: string | null,
  fs: FileSystem,
): string[] {
  const usedResolved = usedConfigPath ? path.resolve(usedConfigPath) : null;
  let entries: ReturnType<FileSystem["readdir"]>;
  try {
    entries = fs.readdir(workspaceRoot);
  } catch {
    return [];
  }
  return entries
    .filter((entry) => entry.isFile() && /^tsconfig.*\.json$/.test(entry.name))
    .map((entry) => path.resolve(workspaceRoot, entry.name))
    .filter((abs) => abs !== usedResolved)
    .sort()
    .slice(0, MAX_OTHER_CONFIGS);
}

export function describeCheckedScope(
  checkedFiles: ReadonlySet<string>,
  walkedFiles: Iterable<string>,
  tsConfigPath: string | null,
  workspaceRoot: string,
  fs: FileSystem = defaultFs,
): CheckedScope {
  const checkedCount = [...checkedFiles].filter((f) => isOwnWorkspaceFile(f, workspaceRoot)).length;
  const uncheckedCount = [...walkedFiles].filter(
    (f) => isOwnWorkspaceFile(f, workspaceRoot) && !checkedFiles.has(f),
  ).length;
  return {
    checked: { files: checkedCount, tsconfig: tsConfigPath },
    unchecked: {
      files: uncheckedCount,
      reason: tsConfigPath ? `outside ${tsConfigPath}` : "no tsconfig",
      otherConfigs: findOtherConfigs(workspaceRoot, tsConfigPath, fs),
    },
  };
}
