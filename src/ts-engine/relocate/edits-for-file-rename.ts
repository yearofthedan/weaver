import type { FileTextEdit } from "../../operations/engine.js";
import { isCoexistingJsFileEdit } from "../imports/rewrite-importers-of-moved-file.js";
import type { ProjectHost } from "../project/project-host.js";

export async function getEditsForFileRename(
  host: ProjectHost,
  oldPath: string,
  newPath: string,
): Promise<FileTextEdit[]> {
  const project = host.getProjectForFile(oldPath);
  if (!project.getSourceFile(oldPath)) {
    project.addSourceFileAtPath(oldPath);
  }

  const ls = project.getLanguageService().compilerObject;
  const edits = ls.getEditsForFileRename(oldPath, newPath, {}, {});

  return edits
    .filter((e) => e.textChanges.length > 0)
    .map((e) => ({
      fileName: e.fileName,
      textChanges: e.textChanges
        .filter((c) => !isCoexistingJsFileEdit(e.fileName, c.span.start, c.span.length))
        .map((c) => ({
          span: { start: c.span.start, length: c.span.length },
          newText: c.newText,
        })),
    }))
    .filter((e) => e.textChanges.length > 0);
}
