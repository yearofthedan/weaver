import type { GetTypeErrorsResult } from "../../operations/types.js";
import type { ProjectHost } from "../project/project-host.js";
import { semanticErrorReport } from "./semantic-error-report.js";

export function tsGetTypeErrors(compiler: ProjectHost, file: string): GetTypeErrorsResult {
  const ls = compiler.getDiagnosticServiceForFile(file);
  return semanticErrorReport(ls, file);
}
