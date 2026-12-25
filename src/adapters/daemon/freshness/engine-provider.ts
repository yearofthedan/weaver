import type { Engine } from "../../../operations/engine.js";
import type { EngineFactory } from "./engine-factory.js";
import type { ProjectEngine } from "./project-engine.js";

class EngineProvider {
  private engine: ProjectEngine | undefined;
  private createEngine: EngineFactory | undefined;

  useFactory = (createEngine: EngineFactory): void => {
    this.createEngine = createEngine;
    this.engine = undefined;
  };

  getProjectEngine = async (workspaceRoot: string): Promise<Engine> => {
    if (!this.engine) {
      if (!this.createEngine) throw new Error("engineProvider has no engine factory");
      this.engine = await this.createEngine(workspaceRoot);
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
