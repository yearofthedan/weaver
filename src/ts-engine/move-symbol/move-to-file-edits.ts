import { type Node, type Project, type SourceFile, SyntaxKind, ts } from "ts-morph";
import { EngineError } from "../../domain/errors.js";

const MOVE_TO_FILE = "Move to file";

export function moveToFileEdits(
  project: Project,
  declaration: Node,
  destFile: string,
  newline: string,
): ts.FileTextChanges[] {
  const source = declaration.getSourceFile();
  const editsQuoting = (quotePreference: "single" | "double") =>
    project.getLanguageService().compilerObject.getEditsForRefactor(
      source.getFilePath(),
      ts.getDefaultFormatCodeSettings(newline),
      { pos: declaration.getStart(), end: declaration.getEnd() },
      MOVE_TO_FILE,
      MOVE_TO_FILE,
      {
        allowTextChangesInNewFiles: true,
        importModuleSpecifierEnding: importEnding(project.getCompilerOptions()),
        preferTypeOnlyAutoImports: true,
        quotePreference,
      },
      { targetFile: destFile },
    )?.edits ?? [];

  const doubleQuoted = editsQuoting("double");
  if (doubleQuoted.length === 0) {
    throw new EngineError(
      `Cannot move a declaration to ${destFile}: it is not a TypeScript or JavaScript file.`,
      "NOT_SUPPORTED",
    );
  }
  const singleQuoted = editsQuoting("single");
  return doubleQuoted.map((edit, i) =>
    writesSingleQuotes(project.getSourceFileOrThrow(edit.fileName), source)
      ? singleQuoted[i]
      : edit,
  );
}

function importEnding(options: ts.CompilerOptions): "js" | "auto" {
  const { module = ts.ModuleKind.None, allowImportingTsExtensions } = options;
  const isNodeModule = module >= ts.ModuleKind.Node16 && module <= ts.ModuleKind.NodeNext;
  return isNodeModule || allowImportingTsExtensions ? "js" : "auto";
}

function writesSingleQuotes(sourceFile: SourceFile, fallback: SourceFile): boolean {
  const [literal] = [sourceFile, fallback].flatMap(
    (sf) => sf.getFirstDescendantByKind(SyntaxKind.StringLiteral) ?? [],
  );
  return literal?.getText().startsWith("'") ?? false;
}
