import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "getTypeErrors scenarios",
  fileURLToPath(new URL("./getTypeErrors.scenarios.yaml", import.meta.url)),
);
