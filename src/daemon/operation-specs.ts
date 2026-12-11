import { z } from "zod";

const RenameArgsSchema = z.object({
  file: z.string().min(1, "file path is required").describe("Absolute path to the file"),
  line: z.coerce
    .number()
    .int()
    .positive("line must be a positive integer (1-based)")
    .describe("Line number (1-based)"),
  col: z.coerce
    .number()
    .int()
    .positive("col must be a positive integer (1-based)")
    .describe("Column number (1-based)"),
  newName: z
    .string()
    .min(1, "newName is required")
    .regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, "newName must be a valid identifier")
    .describe("New name for the symbol"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const MoveArgsSchema = z.object({
  oldPath: z.string().min(1, "oldPath is required").describe("Absolute path to the file to move"),
  newPath: z.string().min(1, "newPath is required").describe("Absolute destination path"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const MoveSymbolArgsSchema = z.object({
  sourceFile: z
    .string()
    .min(1, "sourceFile is required")
    .describe("Absolute path to the file containing the symbol"),
  symbolName: z
    .string()
    .min(1, "symbolName is required")
    .regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, "symbolName must be a valid identifier")
    .describe("Name of the exported symbol to move"),
  destFile: z
    .string()
    .min(1, "destFile is required")
    .describe("Absolute path of the destination file (created if it does not exist)"),
  force: z
    .boolean()
    .optional()
    .describe(
      "When true and the destination already exports a symbol with the same name, replace the existing declaration with the source version. When false or omitted, returns SYMBOL_EXISTS error on conflict.",
    ),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const FindReferencesArgsSchema = z.object({
  file: z.string().min(1, "file path is required").describe("Absolute path to the file"),
  line: z.coerce
    .number()
    .int()
    .positive("line must be a positive integer (1-based)")
    .describe("Line number (1-based)"),
  col: z.coerce
    .number()
    .int()
    .positive("col must be a positive integer (1-based)")
    .describe("Column number (1-based)"),
});

const GetDefinitionArgsSchema = z.object({
  file: z.string().min(1, "file path is required").describe("Absolute path to the file"),
  line: z.coerce
    .number()
    .int()
    .positive("line must be a positive integer (1-based)")
    .describe("Line number (1-based)"),
  col: z.coerce
    .number()
    .int()
    .positive("col must be a positive integer (1-based)")
    .describe("Column number (1-based)"),
});

const FindImportersArgsSchema = z.object({
  file: z.string().min(1, "file path is required").describe("Absolute path to the file"),
});

const SearchTextArgsSchema = z.object({
  pattern: z
    .string()
    .min(1, "pattern is required")
    .describe("ECMAScript regex pattern to search for"),
  glob: z
    .string()
    .optional()
    .describe(
      "Optional glob to restrict which files are searched (e.g. '**/*.ts', '**/*.{ts,tsx}'). Brace groups like {ts,tsx} are expanded. Character classes [...] and nested braces are not supported and throw INVALID_GLOB.",
    ),
  excludeGlob: z
    .string()
    .optional()
    .describe(
      "Optional glob of files to exclude, applied after `glob` (e.g. 'docs/archive/**'). Exclude multiple trees with a brace group: '{docs/archive/**,dist/**}'. Same syntax and limits as `glob`.",
    ),
  context: z.coerce
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Lines of context before and after each match (like grep -C)"),
  maxResults: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .describe("Cap on total matches returned (default 500)"),
});

const TextEditSchema = z.object({
  file: z.string().min(1).describe("Absolute path to the file"),
  line: z.coerce.number().int().positive().describe("Line number (1-based)"),
  col: z.coerce.number().int().positive().describe("Column number (1-based)"),
  oldText: z.string().describe("Text that must be present at the given position"),
  newText: z.string().describe("Text to write in place of oldText"),
});

const ReplaceTextBaseSchema = z.object({
  pattern: z.string().optional().describe("Regex pattern to replace (pattern mode)"),
  replacement: z
    .string()
    .optional()
    .describe("Replacement string; supports $1, $2, ... backreferences (pattern mode)"),
  glob: z
    .string()
    .optional()
    .describe(
      "Optional glob to restrict which files are modified (pattern mode). Brace groups like {ts,js} are expanded. Character classes [...] and nested braces throw INVALID_GLOB.",
    ),
  excludeGlob: z
    .string()
    .optional()
    .describe(
      "Optional glob of files to exclude, applied after `glob` (e.g. 'docs/archive/**'). Exclude multiple trees with a brace group: '{docs/archive/**,dist/**}'. Same syntax and limits as `glob`.",
    ),
  edits: z.array(TextEditSchema).optional().describe("Surgical edits array (surgical mode)"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const GetTypeErrorsBaseSchema = z.object({
  file: z
    .string()
    .min(1, "file path must not be empty")
    .optional()
    .describe(
      "Absolute path to a single .ts, .tsx, .mts, .cts, .js, or .jsx file to check (omit to check the whole project)",
    ),
  tsconfig: z
    .string()
    .min(1, "tsconfig path must not be empty")
    .optional()
    .describe(
      "Absolute path, or a path relative to the workspace root, of the tsconfig.json to answer for (omit to use the tsconfig discovered from the workspace root). Mutually exclusive with file.",
    ),
});

const GetTypeErrorsArgsSchema = GetTypeErrorsBaseSchema.refine(
  (d) => !(d.file !== undefined && d.tsconfig !== undefined),
  { message: "Provide either 'file' or 'tsconfig', not both" },
);

const DeleteFileArgsSchema = z.object({
  file: z
    .string()
    .min(1, "file path is required")
    .describe("Absolute path to the .ts, .tsx, .js, or .jsx file to delete"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check on modified files; defaults to on"),
});

const ExtractFunctionArgsSchema = z.object({
  file: z
    .string()
    .min(1, "file path is required")
    .describe("Absolute path to the .ts or .tsx file containing the code to extract"),
  startLine: z.coerce
    .number()
    .int()
    .positive("startLine must be a positive integer (1-based)")
    .describe("Start line of the selection (1-based)"),
  startCol: z.coerce
    .number()
    .int()
    .positive("startCol must be a positive integer (1-based)")
    .describe("Start column of the selection (1-based)"),
  endLine: z.coerce
    .number()
    .int()
    .positive("endLine must be a positive integer (1-based)")
    .describe("End line of the selection (1-based)"),
  endCol: z.coerce
    .number()
    .int()
    .positive("endCol must be a positive integer (1-based)")
    .describe(
      "End column of the selection (1-based, inclusive). Must cover the last character of the last statement.",
    ),
  functionName: z
    .string()
    .min(1, "functionName is required")
    .regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, "functionName must be a valid identifier")
    .describe("Name for the extracted function (must be a valid identifier)"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const SetExportArgsSchema = z.object({
  file: z
    .string()
    .min(1, "file path is required")
    .describe("Absolute path to the .ts or .tsx file containing the declaration"),
  symbolName: z
    .string()
    .min(1, "symbolName is required")
    .regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, "symbolName must be a valid identifier")
    .describe("Name of the top-level declaration whose visibility changes"),
  exported: z
    .boolean()
    .describe("True adds the export keyword to the declaration; false removes it"),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

const ReplaceTextArgsSchema = ReplaceTextBaseSchema.refine(
  (d) => {
    const hasPattern = d.pattern !== undefined && d.replacement !== undefined;
    const hasEdits = d.edits !== undefined;
    return hasPattern !== hasEdits; // XOR — exactly one mode must be provided
  },
  { message: "Provide either 'pattern'+'replacement' or 'edits', not both" },
).refine(
  (d) => {
    const hasEdits = d.edits !== undefined;
    const hasGlob = d.glob !== undefined || d.excludeGlob !== undefined;
    return !(hasEdits && hasGlob);
  },
  { message: "glob/excludeGlob only apply in pattern mode; do not combine with edits" },
);

const MoveDirectoryArgsSchema = z.object({
  oldPath: z
    .string()
    .min(1, "oldPath is required")
    .describe("Absolute path to the source directory"),
  newPath: z
    .string()
    .min(1, "newPath is required")
    .describe(
      "Absolute path to the destination directory (created if needed; must not already exist as a non-empty directory)",
    ),
  checkTypeErrors: z
    .boolean()
    .optional()
    .describe("When false, skip the post-write type check; defaults to on"),
});

type PathParamRole = "source" | "destination" | "opaque" | "tsconfig";

export interface OperationSpec {
  cliName: string;
  /** Validates params at the socket boundary; the CLI renders its --help from it. */
  schema: z.ZodType<Record<string, unknown>>;
  /** The params holding file paths: the CLI resolves them, the dispatcher checks each by role. */
  pathParams: ReadonlyArray<readonly [string, PathParamRole]>;
}

/** Every operation the daemon dispatches and the CLI exposes, keyed by daemon method name. */
export const OPERATION_SPECS = {
  rename: { cliName: "rename", schema: RenameArgsSchema, pathParams: [["file", "source"]] },
  moveFile: {
    cliName: "move-file",
    schema: MoveArgsSchema,
    pathParams: [
      ["oldPath", "source"],
      ["newPath", "destination"],
    ],
  },
  moveDirectory: {
    cliName: "move-directory",
    schema: MoveDirectoryArgsSchema,
    pathParams: [
      ["oldPath", "opaque"],
      ["newPath", "opaque"],
    ],
  },
  moveSymbol: {
    cliName: "move-symbol",
    schema: MoveSymbolArgsSchema,
    pathParams: [
      ["sourceFile", "source"],
      ["destFile", "destination"],
    ],
  },
  extractFunction: {
    cliName: "extract-function",
    schema: ExtractFunctionArgsSchema,
    pathParams: [["file", "source"]],
  },
  setExport: {
    cliName: "set-export",
    schema: SetExportArgsSchema,
    pathParams: [["file", "source"]],
  },
  findImporters: {
    cliName: "find-importers",
    schema: FindImportersArgsSchema,
    pathParams: [["file", "source"]],
  },
  findReferences: {
    cliName: "find-references",
    schema: FindReferencesArgsSchema,
    pathParams: [["file", "source"]],
  },
  getDefinition: {
    cliName: "get-definition",
    schema: GetDefinitionArgsSchema,
    pathParams: [["file", "source"]],
  },
  getTypeErrors: {
    cliName: "get-type-errors",
    schema: GetTypeErrorsArgsSchema,
    pathParams: [
      ["file", "source"],
      ["tsconfig", "tsconfig"],
    ],
  },
  searchText: { cliName: "search-text", schema: SearchTextArgsSchema, pathParams: [] },
  deleteFile: {
    cliName: "delete-file",
    schema: DeleteFileArgsSchema,
    pathParams: [["file", "source"]],
  },
  replaceText: {
    cliName: "replace-text",
    schema: ReplaceTextArgsSchema,
    pathParams: [["edits[].file", "opaque"]],
  },
} satisfies Record<string, OperationSpec>;
