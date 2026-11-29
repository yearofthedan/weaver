import type { TsMorphEngine } from "../ts-engine/engine.js";
import type { Engine } from "../ts-engine/types.js";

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

/**
 * Refresh a single file's cached state. Called by the watcher on `change`
 * events — cheaper than dropping the whole engine.
 */
export function invalidateFile(filePath: string): void {
  projectEngineSingleton?.refreshFile(filePath);
}

/**
 * Re-read one file into the loaded engine, without discarding what it holds
 * around it. Called for every path a dispatch wrote, once that operation has
 * returned and holds no nodes into the project.
 */
export function refreshWrittenFile(filePath: string): void {
  projectEngineSingleton?.refreshWrittenFile(filePath);
}

/**
 * Drop one file's retained diagnostic parse, if the engine is loaded. Called
 * for every source file the daemon writes, so a later check cannot be answered
 * from the text that was there before the write.
 */
export function evictDiagnosticParse(filePath: string): void {
  projectEngineSingleton?.evictDiagnosticParse(filePath);
}

/** Drop every diagnostic service and parse in the loaded engine. */
export function evictAllDiagnosticParses(): void {
  projectEngineSingleton?.evictAllDiagnosticParses();
}

/**
 * Drop the loaded engine so the next request builds it again from disk. Called
 * by the watcher on `add` and `unlink` events — structural changes that require
 * the full project graph to be rebuilt.
 */
export function invalidateAll(): void {
  projectEngineSingleton = undefined;
}
