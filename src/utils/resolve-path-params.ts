import * as path from "node:path";

interface PathParamDeclaration {
  container: string | null;
  key: string;
}

const NESTED_DECLARATION = /^([^[\].]+)\[\]\.([^[\].]+)$/;

function parsePathParam(declaration: string): PathParamDeclaration {
  const nested = NESTED_DECLARATION.exec(declaration);
  return nested === null
    ? { container: null, key: declaration }
    : { container: nested[1], key: nested[2] };
}

function pathParamTargets(
  params: Record<string, unknown>,
  container: string | null,
): Record<string, unknown>[] {
  if (container === null) return [params];
  const elements = params[container];
  if (!Array.isArray(elements)) return [];
  return elements.filter(
    (element): element is Record<string, unknown> =>
      element !== null && typeof element === "object",
  );
}

export function resolveRelativePaths(
  params: Record<string, unknown>,
  pathParams: string[],
  workspace: string,
): void {
  for (const declaration of pathParams) {
    const { container, key } = parsePathParam(declaration);
    for (const target of pathParamTargets(params, container)) {
      const val = target[key];
      if (typeof val === "string" && !path.isAbsolute(val)) {
        target[key] = path.resolve(workspace, val);
      }
    }
  }
}

export function declaredPathValues(params: Record<string, unknown>, declaration: string): string[] {
  const { container, key } = parsePathParam(declaration);
  const values: string[] = [];
  for (const target of pathParamTargets(params, container)) {
    const value = target[key];
    if (typeof value === "string") values.push(value);
  }
  return values;
}
