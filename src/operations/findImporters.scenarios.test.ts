import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "findImporters scenarios",
  fileURLToPath(new URL("./findImporters.scenarios", import.meta.url)),
);
