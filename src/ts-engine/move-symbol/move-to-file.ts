import type { Node, Project, SourceFile } from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { keepDeclarationVerbatim } from "./keep-declaration-verbatim.js";
import { moveToFileEdits } from "./move-to-file-edits.js";
import { newlineOf } from "./newline-of.js";
import { settleModuleBindings } from "./settle-module-bindings.js";
import { startWithAttachedComments } from "./start-with-attached-comments.js";

export function moveToFile(
  project: Project,
  statement: Node,
  dstSF: SourceFile,
  scope: WorkspaceScope,
): SourceFile[] {
  const srcSF = statement.getSourceFile();
  const { header, comments, moved } = setCommentsAside(srcSF, statement);
  const destFile = dstSF.getFilePath();
  const { edits, declarationText, carriedImports } = keepDeclarationVerbatim(
    moveToFileEdits(project, moved, destFile),
    moved,
    destFile,
  );
  const sourceText = srcSF.getFullText();
  const destNewline = newlineOf(dstSF.getFullText(), sourceText);

  const changed: SourceFile[] = [];
  for (const { fileName, textChanges } of edits) {
    if (scope.contains(fileName)) {
      const file = project.getSourceFileOrThrow(fileName);
      const newline = newlineOf(file.getFullText(), sourceText);
      changed.push(
        file.applyTextChanges(
          textChanges.map(({ span, newText }) => ({
            span,
            newText: withNewline(newText, newline),
          })),
        ),
      );
    } else {
      scope.recordSkipped(fileName);
    }
  }

  if (changed.includes(srcSF)) {
    const remaining = header + srcSF.getFullText().trimStart();
    setText(srcSF, remaining.replace(/\s+$/, newlineOf(sourceText)));
  }
  const existingText = dstSF.getFullText().trim();
  const before = existingText.length > 0 ? existingText + destNewline + destNewline : "";
  setText(dstSF, before + withNewline(comments + declarationText, destNewline) + destNewline);
  settleModuleBindings(dstSF, carriedImports, before.length);
  return changed;
}

// workaround: TypeScript 6.0.2 throws "Changes overlap" when it moves the first statement from below a comment and adds an import to the source; remove when it no longer does.
function setCommentsAside(
  srcSF: SourceFile,
  statement: Node,
): { header: string; comments: string; moved: Node } {
  if (srcSF.getStatements()[0] !== statement) return { header: "", comments: "", moved: statement };
  const text = srcSF.getFullText();
  const attachedStart = startWithAttachedComments(statement);
  const declarationStart = statement.getStart();
  setText(srcSF, text.slice(declarationStart));
  return {
    header: text.slice(0, attachedStart),
    comments: text.slice(attachedStart, declarationStart),
    moved: srcSF.getStatements()[0],
  };
}

function withNewline(text: string, newline: string): string {
  return text.replace(/\r?\n/g, newline);
}

function setText(sourceFile: SourceFile, newText: string): void {
  sourceFile.applyTextChanges([{ span: { start: 0, length: sourceFile.getFullWidth() }, newText }]);
}
