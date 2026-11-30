import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "rename scenarios",
  fileURLToPath(new URL("./rename.scenarios.yaml", import.meta.url)),
);
