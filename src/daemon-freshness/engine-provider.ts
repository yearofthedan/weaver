import type { Engine } from "../operations/engine.js";
import type { TsMorphEngine } from "../ts-engine/engine.js";

let projectEngineSingleton: TsMorphEngine | undefined;

async function getProjectEngine(workspaceRoot: string): Promise<Engine> {
  if (!projectEngineSingleton) {
    const { TsMorphEngine } = await import("../ts-engine/engine.js");
    projectEngineSingleton = new TsMorphEngine(workspaceRoot);
  }
  return projectEngineSingleton;
}

function invalidateFile(filePath: string): void {
  projectEngineSingleton?.refreshFile(filePath);
}

function refreshWrittenFile(filePath: string): void {
  projectEngineSingleton?.refreshWrittenFile(filePath);
}

function evictDiagnosticParse(filePath: string): void {
  projectEngineSingleton?.evictDiagnosticParse(filePath);
}

function evictAllDiagnosticParses(): void {
  projectEngineSingleton?.evictAllDiagnosticParses();
}

function invalidateAll(): void {
  projectEngineSingleton = undefined;
}

export const engineProvider = {
  getProjectEngine,
  invalidateFile,
  refreshWrittenFile,
  evictDiagnosticParse,
  evictAllDiagnosticParses,
  invalidateAll,
};
