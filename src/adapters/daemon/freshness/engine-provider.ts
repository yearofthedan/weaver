import type { Engine } from "../../../operations/engine.js";
import type { TsMorphEngine } from "../../../ts-engine/engine.js";

class EngineProvider {
  private engine: TsMorphEngine | undefined;

  getProjectEngine = async (workspaceRoot: string): Promise<Engine> => {
    if (!this.engine) {
      const { TsMorphEngine } = await import("../../../ts-engine/engine.js");
      this.engine = new TsMorphEngine(workspaceRoot);
    }
    return this.engine;
  };

  invalidateFile = (filePath: string): void => {
    this.engine?.refreshFile(filePath);
  };

  refreshWrittenFile = (filePath: string): void => {
    this.engine?.refreshWrittenFile(filePath);
  };

  evictDiagnosticParse = (filePath: string): void => {
    this.engine?.evictDiagnosticParse(filePath);
  };

  evictAllDiagnosticParses = (): void => {
    this.engine?.evictAllDiagnosticParses();
  };

  invalidateAll = (): void => {
    this.engine = undefined;
  };
}

export const engineProvider = new EngineProvider();
