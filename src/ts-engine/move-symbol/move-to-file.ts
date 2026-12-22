import type { ImportDeclaration, Node, Project, SourceFile } from "ts-morph";
import type { WorkspaceScope } from "../../domain/workspace-scope.js";
import { keepDeclarationVerbatim } from "./keep-declaration-verbatim.js";
import { moveToFileEdits } from "./move-to-file-edits.js";
import { startWithAttachedComments } from "./start-with-attached-comments.js";

export function moveToFile(
  project: Project,
  statement: Node,
  dstSF: SourceFile,
  scope: WorkspaceScope,
): SourceFile[] {
  const srcSF = statement.getSourceFile();
  const { header, moved } = setHeaderAside(srcSF, statement);
  const destFile = dstSF.getFilePath();
  const newline = srcSF.getFullText().includes("\r\n") ? "\r\n" : "\n";
  const { edits, declarationText } = keepDeclarationVerbatim(
    moveToFileEdits(project, moved, destFile, newline),
    moved,
    destFile,
  );
  const valueImports = srcSF
    .getImportDeclarations()
    .filter((decl) => !decl.isTypeOnly())
    .flatMap(wholeModuleNames);

  const changed: SourceFile[] = [];
  for (const { fileName, textChanges } of edits) {
    if (scope.contains(fileName)) {
      changed.push(project.getSourceFileOrThrow(fileName).applyTextChanges(textChanges));
    } else {
      scope.recordSkipped(fileName);
    }
  }

  if (changed.includes(srcSF)) {
    setText(srcSF, (header + srcSF.getFullText().trimStart()).replace(/\s+$/, newline));
  }
  const existingText = dstSF.getFullText().trim();
  const parts = existingText.length > 0 ? [existingText, declarationText] : [declarationText];
  setText(dstSF, parts.join(newline + newline) + newline);
  importValuesAsValues(dstSF, valueImports);
  return changed;
}

// workaround: TypeScript 6.0.2 throws "Changes overlap" when it adds an import below a file header and moves the statement after it; remove when it no longer does.
function setHeaderAside(srcSF: SourceFile, statement: Node): { header: string; moved: Node } {
  if (srcSF.getStatements()[0] !== statement) return { header: "", moved: statement };
  const text = srcSF.getFullText();
  const header = text.slice(0, startWithAttachedComments(statement));
  setText(srcSF, text.slice(header.length));
  return { header, moved: srcSF.getStatements()[0] };
}

function importValuesAsValues(sourceFile: SourceFile, valueImports: string[]): void {
  // workaround: TypeScript 6.0.2 writes a carried namespace or `export =` import as `import type` even for a value use; remove when it keeps `import * as`.
  for (const decl of sourceFile.getImportDeclarations()) {
    if (wholeModuleNames(decl).some((name) => valueImports.includes(name))) {
      decl.setIsTypeOnly(false);
    }
  }
}

function wholeModuleNames(decl: ImportDeclaration): string[] {
  return [decl.getNamespaceImport(), decl.getDefaultImport()].flatMap(
    (name) => name?.getText() ?? [],
  );
}

function setText(sourceFile: SourceFile, newText: string): void {
  sourceFile.applyTextChanges([{ span: { start: 0, length: sourceFile.getFullWidth() }, newText }]);
}
