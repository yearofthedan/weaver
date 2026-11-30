import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "setExport scenarios",
  fileURLToPath(new URL("./setExport.scenarios.yaml", import.meta.url)),
);
