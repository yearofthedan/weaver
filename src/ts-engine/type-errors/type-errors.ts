import type { GetTypeErrorsResult } from "../../operations/types.js";
import type { ProjectHost } from "../project/project-host.js";
import { semanticErrorReport } from "./semantic-error-report.js";

export function tsGetTypeErrors(compiler: ProjectHost, file: string): GetTypeErrorsResult | null {
  const service = compiler.getDiagnosticServiceForFile(file);
  if (!service) return null;
  return semanticErrorReport(service, file);
}
