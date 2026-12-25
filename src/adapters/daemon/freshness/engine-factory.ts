import type { ProjectEngine } from "./project-engine.js";

export type EngineFactory = (workspaceRoot: string) => Promise<ProjectEngine>;
