import { EngineError, type ErrorCode } from "../../../domain/errors.js";
import { validateFilePath } from "../../../domain/security.js";
import { WorkspaceScope } from "../../../domain/workspace-scope.js";
import type { Engine } from "../../../operations/engine.js";
import { extractFunction } from "../../../operations/extractFunction.js";
import { findImporters } from "../../../operations/findImporters.js";
import { findReferences } from "../../../operations/findReferences.js";
import { getDefinition } from "../../../operations/getDefinition.js";
import { moveDirectory } from "../../../operations/moveDirectory.js";
import { moveFile } from "../../../operations/moveFile.js";
import { rename } from "../../../operations/rename.js";
import { replaceText } from "../../../operations/replaceText.js";
import { searchText } from "../../../operations/searchText.js";
import { setExport } from "../../../operations/setExport.js";
import { assertFileExists, assertSupportedSourceFile } from "../../../utils/assert-file.js";
import { declaredPathValues } from "../../../utils/resolve-path-params.js";
import { resetDiscoveryCaches } from "../../../utils/ts-project.js";
import { daemonSelfWrites } from "../freshness/daemon-self-writes.js";
import { engineProvider } from "../freshness/engine-provider.js";
import { syncWithDisk } from "../freshness/sync-with-disk.js";
import { OPERATION_SPECS, type OperationSpec } from "./operation-specs.js";
import { getTypeErrorsForFiles } from "./post-write-diagnostics.js";

const defaultFs = daemonSelfWrites.fileSystem;

interface OperationDescriptor extends OperationSpec {
  invoke(
    getEngine: () => Promise<Engine>,
    params: Record<string, unknown>,
    workspace: string,
  ): Promise<unknown>;
}

const OPERATIONS: Readonly<Record<string, OperationDescriptor>> = {
  rename: {
    ...OPERATION_SPECS.rename,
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
    ...OPERATION_SPECS.moveFile,
    async invoke(getEngine, params, workspace) {
      const { oldPath, newPath } = params as { oldPath: string; newPath: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return moveFile(engine, oldPath, newPath, scope);
    },
  },

  moveDirectory: {
    ...OPERATION_SPECS.moveDirectory,
    async invoke(getEngine, params, workspace) {
      const { oldPath, newPath } = params as { oldPath: string; newPath: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      return moveDirectory(engine, oldPath, newPath, scope);
    },
  },

  moveSymbol: {
    ...OPERATION_SPECS.moveSymbol,
    async invoke(getEngine, params, workspace) {
      const { sourceFile, symbolName, destFile, force } = params as {
        sourceFile: string;
        symbolName: string;
        destFile: string;
        force?: boolean;
      };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      const { moveSymbol } = await import("../../../operations/moveSymbol.js");
      return moveSymbol(engine, sourceFile, symbolName, destFile, scope, { force });
    },
  },

  extractFunction: {
    ...OPERATION_SPECS.extractFunction,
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
    ...OPERATION_SPECS.setExport,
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
    ...OPERATION_SPECS.findImporters,
    async invoke(getEngine, params) {
      const { file } = params as { file: string };
      const engine = await getEngine();
      return findImporters(engine, file, defaultFs);
    },
  },

  findReferences: {
    ...OPERATION_SPECS.findReferences,
    async invoke(getEngine, params) {
      const { file, line, col } = params as { file: string; line: number; col: number };
      const engine = await getEngine();
      return findReferences(engine, file, line, col, defaultFs);
    },
  },

  getDefinition: {
    ...OPERATION_SPECS.getDefinition,
    async invoke(getEngine, params) {
      const { file, line, col } = params as { file: string; line: number; col: number };
      const engine = await getEngine();
      return getDefinition(engine, file, line, col, defaultFs);
    },
  },

  searchText: {
    ...OPERATION_SPECS.searchText,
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
    ...OPERATION_SPECS.deleteFile,
    async invoke(getEngine, params, workspace) {
      const { file } = params as { file: string };
      const engine = await getEngine();
      const scope = new WorkspaceScope(workspace, defaultFs);
      const { deleteFile } = await import("../../../operations/deleteFile.js");
      return deleteFile(engine, file, scope);
    },
  },

  replaceText: {
    ...OPERATION_SPECS.replaceText,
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
} satisfies Record<keyof typeof OPERATION_SPECS, OperationDescriptor>;

export type DispatchError = {
  status: "error";
  error: ErrorCode;
  message: string;
  stack?: string;
};

export type DispatchResponse =
  | ({ status: "success" | "warn" } & Record<string, unknown>)
  | DispatchError;

function stripWorkspacePrefix(stack: string, workspace: string): string {
  return stack.replaceAll(`${workspace}/`, "");
}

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

function pathViolation(
  value: string,
  declaration: string,
  scope: WorkspaceScope,
): DispatchError | null {
  const pathResult = validateFilePath(value);
  if (!pathResult.ok) {
    return {
      status: "error",
      error: "INVALID_PATH",
      message:
        pathResult.reason === "CONTROL_CHARS"
          ? `path contains control characters: ${declaration}`
          : `path contains URI fragment or query character: ${declaration}`,
    };
  }
  if (!scope.contains(value)) {
    return {
      status: "error",
      error: "WORKSPACE_VIOLATION",
      message: `${declaration} is outside the workspace: ${value}`,
    };
  }
  return null;
}

function assertDeclaredFilesUsable(
  descriptor: OperationDescriptor,
  params: Record<string, unknown>,
  scope: WorkspaceScope,
): void {
  for (const [declaration, role] of descriptor.pathParams) {
    if (role === "opaque") continue;
    for (const value of declaredPathValues(params, declaration)) {
      if (role === "source") assertFileExists(value, scope.fs);
      assertSupportedSourceFile(value);
    }
  }
}

function validatePathParams(
  descriptor: OperationDescriptor,
  params: Record<string, unknown>,
  workspace: string,
): DispatchError | null {
  const scope = new WorkspaceScope(workspace, defaultFs);

  for (const [declaration] of descriptor.pathParams) {
    for (const value of declaredPathValues(params, declaration)) {
      const violation = pathViolation(value, declaration, scope);
      if (violation) return violation;
    }
  }

  assertDeclaredFilesUsable(descriptor, params, scope);
  return null;
}

export async function dispatchRequest(
  req: { method: string; params: Record<string, unknown> },
  workspace: string,
  onActivity?: () => void,
): Promise<DispatchResponse> {
  try {
    resetDiscoveryCaches();
    syncWithDisk(daemonSelfWrites.diskStamps, engineProvider);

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

    const pathError = validatePathParams(descriptor, req.params, workspace);
    if (pathError) return pathError;

    const result = (await descriptor.invoke(
      () => engineProvider.getProjectEngine(workspace),
      parsed.data,
      workspace,
    )) as Record<string, unknown>;

    if (
      parsed.data.checkTypeErrors !== false &&
      Array.isArray(result.filesModified) &&
      (result.filesModified as string[]).length > 0
    ) {
      const engine = await engineProvider.getProjectEngine(workspace);
      const diagnostics = await getTypeErrorsForFiles(
        engine,
        result.filesModified as string[],
        new WorkspaceScope(workspace, defaultFs),
      );
      result.typeErrors = diagnostics.typeErrors;
      result.typeErrorCount = diagnostics.typeErrorCount;
      result.typeErrorsTruncated = diagnostics.typeErrorsTruncated;
      result.filesNotTypeChecked = diagnostics.filesNotTypeChecked;
    }

    const hasTypeErrors = typeof result.typeErrorCount === "number" && result.typeErrorCount > 0;
    const hasUnchecked =
      Array.isArray(result.filesNotTypeChecked) && result.filesNotTypeChecked.length > 0;
    const status = hasTypeErrors || hasUnchecked ? ("warn" as const) : ("success" as const);
    return { status, ...result };
  } catch (err) {
    return toDispatchError(err, req.method, workspace);
  } finally {
    refreshWrittenFiles();
    onActivity?.();
  }
}

function refreshWrittenFiles(): void {
  for (const filePath of daemonSelfWrites.drainPending()) {
    try {
      engineProvider.refreshWrittenFile(filePath);
    } catch {}
  }
}
