import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import type { GetTypeErrorsResult } from "../../operations/types.js";
import { findTsConfig } from "../../utils/ts-project.js";
import type { ProjectHost } from "../project/project-host.js";
import { semanticErrorReport } from "./semantic-error-report.js";
import { describeCheckedScope, typeCheckedFiles } from "./type-check-scope.js";

function tsGetTypeErrorsForFile(compiler: ProjectHost, absPath: string): GetTypeErrorsResult {
  const ls = compiler.getDiagnosticServiceForFile(absPath);
  return semanticErrorReport(ls, [absPath]);
}

function tsGetTypeErrorsForProject(
  compiler: ProjectHost,
  workspace: string,
  explicitTsConfig: string | null,
): GetTypeErrorsResult {
  const tsConfigPath = explicitTsConfig ?? findTsConfig(workspace);
  const ls = compiler.getDiagnosticServiceForConfig(tsConfigPath);
  const program = ls.getProgram();
  const seed = compiler.getSeedFilePathsForConfig(tsConfigPath);
  // The full walked set is needed regardless of seed now — describeCheckedScope compares
  // it against the closure to report what a tsconfig-scoped check left out. Read straight
  // off the diagnostic program rather than ts-morph's project, since that's the file list
  // `checked` is about to be compared against for this same program's module resolution.
  const walked = program.getSourceFiles().map((sf) => sf.fileName);
  const checked = typeCheckedFiles(seed, seed === null ? walked : [], program);
  // getSemanticDiagnostics throws for a path outside the compiled program, and
  // addWorkspaceFiles deliberately adds files the program excludes (.js with allowJs unset)
  // so that a move can still repoint their imports.
  const inProgram = [...checked].filter(
    (filePath) => program.getSourceFile(filePath) !== undefined,
  );
  return {
    ...semanticErrorReport(ls, inProgram),
    ...describeCheckedScope(checked, walked, tsConfigPath, workspace),
  };
}

export function tsGetTypeErrors(
  compiler: ProjectHost,
  file: string | undefined,
  scope: WorkspaceScope,
  explicitTsConfig: string | null = null,
): GetTypeErrorsResult {
  if (file !== undefined) {
    return tsGetTypeErrorsForFile(compiler, file);
  }
  return tsGetTypeErrorsForProject(compiler, scope.root, explicitTsConfig);
}
