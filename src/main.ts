#!/usr/bin/env node
import { runCli } from "./adapters/cli/cli.js";

runCli(async (workspaceRoot) => {
  const { TsMorphEngine } = await import("./ts-engine/engine.js");
  return new TsMorphEngine(workspaceRoot);
});
