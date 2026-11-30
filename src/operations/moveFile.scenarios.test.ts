import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "moveFile scenarios",
  fileURLToPath(new URL("./moveFile.scenarios.yaml", import.meta.url)),
);
