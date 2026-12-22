import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "findReferences scenarios",
  fileURLToPath(new URL("./findReferences.scenarios", import.meta.url)),
);
