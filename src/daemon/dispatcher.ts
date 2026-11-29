import {
  DeleteFileArgsSchema,
  ExtractFunctionArgsSchema,
  FindImportersArgsSchema,
  FindReferencesArgsSchema,
  GetDefinitionArgsSchema,
  GetTypeErrorsArgsSchema,
  MoveArgsSchema,
  MoveDirectoryArgsSchema,
  MoveSymbolArgsSchema,
  RenameArgsSchema,
  ReplaceTextArgsSchema,
  SearchTextArgsSchema,
  SetExportArgsSchema,
} from "../adapters/schema.js";
import { EngineError, type ErrorCode } from "../domain/errors.js";
import { validateFilePath } from "../domain/security.js";
import { WorkspaceScope } from "../domain/workspace-scope.js";
import { extractFunction } from "../operations/extractFunction.js";
import { findImporters } from "../operations/findImporters.js";
import { findReferences } from "../operations/findReferences.js";
import { getDefinition } from "../operations/getDefinition.js";
import { getTypeErrors } from "../operations/getTypeErrors.js";
import { moveDirectory } from "../operations/moveDirectory.js";
import { moveFile } from "../operations/moveFile.js";
import { rename } from "../operations/rename.js";
import { replaceText } from "../operations/replaceText.js";
import { searchText } from "../operations/searchText.js";
import { setExport } from "../operations/setExport.js";
import type { Engine } from "../ts-engine/types.js";
import { assertFileExists, assertSupportedSourceFile } from "../utils/assert-file.js";
import { declaredPathValues } from "../utils/resolve-path-params.js";
import { resetDiscoveryCaches } from "../utils/ts-project.js";
import { getProjectEngine, refreshWrittenFile } from "./engine-provider.js";
import { getTypeErrorsForFiles } from "./post-write-diagnostics.js";
import { drainPendingMutations, getSharedFileSystem } from "./self-write-state.js";

/**
 * Every dispatched operation shares this instance rather than constructing
 * its own, so a write one operation makes is visible — through the same
 * object — to every `WorkspaceScope` built for the requests that follow.
 * Mirrors the `defaultFs` precedent in `daemon.ts`.
 */
const defaultFs = getSharedFileSystem();

export { shouldSuppressSelfWrite } from "./self-write-state.js";

// ─── Operation descriptor table ───────────────────────────────────────────

type PathParamRole = "source" | "destination" | "opaque" | "tsconfig";

interface OperationDescriptor {
  pathParams: ReadonlyArray<readonly [string, PathParamRole]>;
  /** Zod schema used to validate incoming params at the socket boundary. */
  schema: {
    safeParse(
      data: unknown,
    ):
      | { success: true; data: Record<string, unknown> }
      | { success: false; error: { issues: Array<{ message: string }> } };
  };
  /** Call the appropriate compiler method and return the raw result. */
  invoke(
    getEngine: () => Promise<Engine>,
    params: Record<string, unknown>,
    workspace: string,
  ): Promise<unknown>;
}

const OPERATIONS: Record<string, OperationDescriptor> = {
  rename: {
    pathParams: [["file", "source"]],
    schema: RenameArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { file, line, col, newName } = params as {
        file: string;
        line: number;
        col: number;
        newName: string;
      };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return rename(engine, file, line, col, newName, scope);
    },
  },

  moveFile: {
    pathParams: [
      ["oldPath", "source"],
      ["newPath", "destination"],
    ],
    schema: MoveArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { oldPath, newPath } = params as { oldPath: string; newPath: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return moveFile(engine, oldPath, newPath, scope);
    },
  },

  moveDirectory: {
    pathParams: [
      ["oldPath", "opaque"],
      ["newPath", "opaque"],
    ],
    schema: MoveDirectoryArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { oldPath, newPath } = params as { oldPath: string; newPath: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return moveDirectory(engine, oldPath, newPath, scope);
    },
  },

  moveSymbol: {
    pathParams: [
      ["sourceFile", "source"],
      ["destFile", "destination"],
    ],
    schema: MoveSymbolArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { sourceFile, symbolName, destFile, force } = params as {
        sourceFile: string;
        symbolName: string;
        destFile: string;
        force?: boolean;
      };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      const { moveSymbol } = await import("../operations/moveSymbol.js");
      return moveSymbol(engine, sourceFile, symbolName, destFile, scope, { force });
    },
  },

  extractFunction: {
    pathParams: [["file", "source"]],
    schema: ExtractFunctionArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { file, startLine, startCol, endLine, endCol, functionName } = params as {
        file: string;
        startLine: number;
        startCol: number;
        endLine: number;
        endCol: number;
        functionName: string;
      };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return extractFunction(
        engine,
        file,
        startLine,
        startCol,
        endLine,
        endCol,
        functionName,
        scope,
      );
    },
  },

  setExport: {
    pathParams: [["file", "source"]],
    schema: SetExportArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { file, symbolName, exported } = params as {
        file: string;
        symbolName: string;
        exported: boolean;
      };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return setExport(engine, file, symbolName, exported, scope);
    },
  },

  findImporters: {
    pathParams: [["file", "source"]],
    schema: FindImportersArgsSchema,
    async invoke(getEngine, params) {
      const { file } = params as { file: string };
      const engine = await getEngine();
      return findImporters(engine, file, defaultFs);
    },
  },

  findReferences: {
    pathParams: [["file", "source"]],
    schema: FindReferencesArgsSchema,
    async invoke(getEngine, params) {
      const { file, line, col } = params as { file: string; line: number; col: number };
      const engine = await getEngine();
      return findReferences(engine, file, line, col, defaultFs);
    },
  },

  getDefinition: {
    pathParams: [["file", "source"]],
    schema: GetDefinitionArgsSchema,
    async invoke(getEngine, params) {
      const { file, line, col } = params as { file: string; line: number; col: number };
      const engine = await getEngine();
      return getDefinition(engine, file, line, col, defaultFs);
    },
  },

  getTypeErrors: {
    pathParams: [
      ["file", "source"],
      ["tsconfig", "tsconfig"],
    ],
    schema: GetTypeErrorsArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { file, tsconfig } = params as { file?: string; tsconfig?: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return getTypeErrors(engine, file, scope, tsconfig);
    },
  },

  searchText: {
    pathParams: [],
    schema: SearchTextArgsSchema,
    async invoke(_getEngine, params, workspace) {
      const { pattern, glob, excludeGlob, context, maxResults } = params as {
        pattern: string;
        glob?: string;
        excludeGlob?: string;
        context?: number;
        maxResults?: number;
      };
      const scope = new WorkspaceScope(workspace, defaultFs);
      return searchText(pattern, scope, { glob, excludeGlob, context, maxResults });
    },
  },

  deleteFile: {
    pathParams: [["file", "source"]],
    schema: DeleteFileArgsSchema,
    async invoke(getEngine, params, workspace) {
      const { file } = params as { file: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      const { deleteFile } = await import("../operations/deleteFile.js");
      return deleteFile(engine, file, scope);
    },
  },

  replaceText: {
    pathParams: [["edits[].file", "opaque"]],
    schema: ReplaceTextArgsSchema,
    async invoke(_getEngine, params, workspace) {
      const { pattern, replacement, glob, excludeGlob, edits } = params as {
        pattern?: string;
        replacement?: string;
        glob?: string;
        excludeGlob?: string;
        edits?: Array<{
          file: string;
          line: number;
          col: number;
          oldText: string;
          newText: string;
        }>;
      };
      const scope = new WorkspaceScope(workspace, defaultFs);
      return replaceText(scope, { pattern, replacement, glob, excludeGlob, edits });
    },
  },
};

/** Canonical list of dispatchable operation names — the single source of truth. */
export const OPERATION_NAMES: string[] = Object.keys(OPERATIONS);

/** The param keys a method declares as file paths; empty for methods with none. */
export function pathParamsFor(method: string): string[] {
  return OPERATIONS[method]?.pathParams.map(([key]) => key) ?? [];
}

// ─── Response types ────────────────────────────────────────────────────────

export type DispatchError = {
  status: "error";
  error: ErrorCode;
  message: string;
  /** Frame lines only, present exclusively on INTERNAL_ERROR. */
  stack?: string;
};

export type DispatchResponse =
  | ({ status: "success" | "warn" } & Record<string, unknown>)
  | DispatchError;

/**
 * Strip the workspace prefix from absolute paths in a stack trace so that
 * responses are portable and don't leak the full host path.
 *
 * `workspace` always arrives resolved (validateWorkspace runs path.resolve and
 * rejects "/"), so it never carries a trailing slash to normalise away.
 */
function stripWorkspacePrefix(stack: string, workspace: string): string {
  return stack.replaceAll(`${workspace}/`, "");
}

/** Frame lines only (drops the leading `Name: message` line), capped and workspace-stripped. */
function formatStack(stack: string, workspace: string): string {
  const frames = stack.split("\n").slice(1, 11);
  return stripWorkspacePrefix(frames.join("\n"), workspace);
}

function toDispatchError(err: unknown, method: string, workspace: string): DispatchError {
  if (EngineError.is(err)) {
    return { status: "error", error: err.code, message: err.message };
  }
  if (err instanceof Error) {
    return {
      status: "error",
      error: "INTERNAL_ERROR",
      message: `${err.name} during '${method}': ${err.message}`,
      ...(err.stack ? { stack: formatStack(err.stack, workspace) } : {}),
    };
  }
  return { status: "error", error: "INTERNAL_ERROR", message: String(err) };
}

// ─── Dispatcher ────────────────────────────────────────────────────────────

export async function dispatchRequest(
  req: { method: string; params: Record<string, unknown> },
  workspace: string,
  /**
   * Invoked once the request has been dispatched, whatever its outcome. The
   * daemon passes its idle timer's `reset`, so the countdown measures the gap
   * between finishing one request and starting the next.
   */
  onActivity?: () => void,
): Promise<DispatchResponse> {
  try {
    // Fresh per dispatch so a tsconfig.json added since the last request is picked up
    // before project discovery.
    resetDiscoveryCaches();

    const descriptor = OPERATIONS[req.method];
    if (!descriptor) {
      return {
        status: "error" as const,
        error: "UNKNOWN_METHOD",
        message: `Unknown method: ${req.method}`,
      };
    }

    const parsed = descriptor.schema.safeParse(req.params);
    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => i.message).join("; ");
      return { status: "error" as const, error: "VALIDATION_ERROR", message };
    }

    const scope = new WorkspaceScope(workspace, defaultFs);
    for (const [declaration] of descriptor.pathParams) {
      // A declaration names one path, or one per element of an array (`edits[].file`). Every
      // current caller supplies every pathParam it declares, except getTypeErrors's
      // `file`/`tsconfig` — both optional, and mutually exclusive with each other, so either
      // (or neither) can be absent from a given request; a missing value yields no paths.
      for (const value of declaredPathValues(req.params, declaration)) {
        const pathResult = validateFilePath(value);
        if (!pathResult.ok) {
          return {
            status: "error" as const,
            error: "INVALID_PATH",
            message:
              pathResult.reason === "CONTROL_CHARS"
                ? `path contains control characters: ${declaration}`
                : `path contains URI fragment or query character: ${declaration}`,
          };
        }
        if (!scope.contains(value)) {
          return {
            status: "error" as const,
            error: "WORKSPACE_VIOLATION",
            message: `${declaration} is outside the workspace: ${value}`,
          };
        }
      }
    }

    for (const [declaration, role] of descriptor.pathParams) {
      if (role === "opaque" || role === "tsconfig") continue;
      for (const value of declaredPathValues(req.params, declaration)) {
        if (role === "source") assertFileExists(value, scope.fs);
        assertSupportedSourceFile(value);
      }
    }

    const tsConfigDeclaration = descriptor.pathParams.find(([, role]) => role === "tsconfig")?.[0];
    const explicitTsConfig =
      tsConfigDeclaration && typeof req.params[tsConfigDeclaration] === "string"
        ? (req.params[tsConfigDeclaration] as string)
        : undefined;

    if (explicitTsConfig !== undefined) {
      // The engine reads this path directly rather than discovering a config from a file,
      // so it doesn't tolerate a miss — checked here, before that read, so a missing or
      // directory tsconfig comes back as FILE_NOT_FOUND rather than whatever
      // ts-morph/TypeScript does when handed a path that isn't a file.
      if (!defaultFs.exists(explicitTsConfig) || defaultFs.stat(explicitTsConfig).isDirectory()) {
        throw new EngineError(`tsconfig not found: ${explicitTsConfig}`, "FILE_NOT_FOUND");
      }
    }

    const result = (await descriptor.invoke(
      () => getProjectEngine(workspace),
      parsed.data,
      workspace,
    )) as Record<string, unknown>;

    if (
      parsed.data.checkTypeErrors !== false &&
      Array.isArray(result.filesModified) &&
      (result.filesModified as string[]).length > 0
    ) {
      const engine = await getProjectEngine(workspace);
      const diagnostics = await getTypeErrorsForFiles(
        engine,
        result.filesModified as string[],
        new WorkspaceScope(workspace, defaultFs),
      );
      result.typeErrors = diagnostics.typeErrors;
      result.typeErrorCount = diagnostics.typeErrorCount;
      result.typeErrorsTruncated = diagnostics.typeErrorsTruncated;
    }

    const status =
      typeof result.typeErrorCount === "number" && result.typeErrorCount > 0
        ? ("warn" as const)
        : ("success" as const);
    return { status, ...result };
  } catch (err) {
    return toDispatchError(err, req.method, workspace);
  } finally {
    refreshWrittenFiles();
    onActivity?.();
  }
}

/**
 * Re-read everything this dispatch wrote into whichever engines are loaded, after the
 * operation has returned and holds no nodes into the project. A write made with
 * `checkTypeErrors: false` has no other refresh: the post-write check never runs, and the
 * watcher suppresses the write.
 */
function refreshWrittenFiles(): void {
  for (const filePath of drainPendingMutations()) {
    try {
      refreshWrittenFile(filePath);
    } catch {
      // A refresh prepares later requests, so losing it for one path leaves that path stale.
      // It must not fail the dispatch: the write is already on disk, and the caller still
      // needs its response.
    }
  }
}
