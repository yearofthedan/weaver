import { type ExportedDeclarations, Node, type SourceFile } from "ts-morph";
import { EngineError } from "../../domain/errors.js";

export class SymbolRef {
  readonly filePath: string;

  readonly name: string;

  readonly declarationText: string;

  readonly statements: Node[];

  readonly declarations: readonly ExportedDeclarations[];

  private readonly _removeFn: () => void;
  private readonly _isDirectExport: boolean;
  private _removed = false;

  private constructor(
    filePath: string,
    name: string,
    declarationText: string,
    statements: Node[],
    declarations: readonly ExportedDeclarations[],
    removeFn: () => void,
    isDirectExport: boolean,
  ) {
    this.filePath = filePath;
    this.name = name;
    this.declarationText = declarationText;
    this.statements = statements;
    this.declarations = declarations;
    this._removeFn = removeFn;
    this._isDirectExport = isDirectExport;
  }

  static fromExport(sourceFile: SourceFile, symbolName: string): SymbolRef {
    const exportedDecls = sourceFile.getExportedDeclarations().get(symbolName);
    if (!exportedDecls) {
      throw new EngineError(
        `Symbol '${symbolName}' not found as an export in ${sourceFile.getFilePath()}`,
        "SYMBOL_NOT_FOUND",
      );
    }

    const rawDecl = exportedDecls[0] as Node;
    const statements = exportedDecls.map(statementOf);
    const [stmt] = statements;

    const declarationText = stmt.getText();
    const removeFn = () => stmt.remove();

    const isDirectExport = rawDecl.getSourceFile().getFilePath() === sourceFile.getFilePath();

    return new SymbolRef(
      sourceFile.getFilePath() as string,
      symbolName,
      declarationText,
      statements,
      exportedDecls,
      removeFn,
      isDirectExport,
    );
  }

  isDirectExport(): boolean {
    return this._isDirectExport;
  }

  remove(): void {
    if (this._removed) return;
    this._removed = true;
    this._removeFn();
  }
}

function statementOf(decl: Node): Node & { remove(): void } {
  return (Node.isVariableDeclaration(decl) ? decl.getParent().getParent() : decl) as Node & {
    remove(): void;
  };
}
