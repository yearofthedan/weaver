import type { Engine } from "../operations/engine.js";
import type { TsMorphEngine } from "../ts-engine/engine.js";

let projectEngineSingleton: TsMorphEngine | undefined;

/**
 * The daemon's project engine, built lazily on first use so a dispatch that
 * consults no compiler — a text operation — builds none.
 */
export async function getProjectEngine(workspaceRoot: string): Promise<Engine> {
  if (!projectEngineSingleton) {
    const { TsMorphEngine } = await import("../ts-engine/engine.js");
    projectEngineSingleton = new TsMorphEngine(workspaceRoot);
  }
  return projectEngineSingleton;
}

export function invalidateFile(filePath: string): void {
  projectEngineSingleton?.refreshFile(filePath);
}

export function refreshWrittenFile(filePath: string): void {
  projectEngineSingleton?.refreshWrittenFile(filePath);
}

export function evictDiagnosticParse(filePath: string): void {
  projectEngineSingleton?.evictDiagnosticParse(filePath);
}

/** Drop every diagnostic service and parse in the loaded engine. */
export function evictAllDiagnosticParses(): void {
  projectEngineSingleton?.evictAllDiagnosticParses();
}

export function invalidateAll(): void {
  projectEngineSingleton = undefined;
}
