import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "moveSymbol scenarios",
  fileURLToPath(new URL("./moveSymbol.scenarios", import.meta.url)),
);
