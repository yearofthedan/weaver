import type { Engine } from '../../../operations/engine.js';

export interface ProjectEngine extends Engine {
  refreshWrittenFile(filePath: string): void;
  markCheckStale(): void;
  stopCheck(): void;
}
