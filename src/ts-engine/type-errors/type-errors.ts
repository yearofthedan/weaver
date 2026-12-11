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
  const walked = program.getSourceFiles().map((sf) => sf.fileName);
  const checked = typeCheckedFiles(seed, seed === null ? walked : [], program);
  // The project also holds files the program excludes, and getSemanticDiagnostics throws on those.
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
