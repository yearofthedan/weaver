import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "getDefinition scenarios",
  fileURLToPath(new URL("./getDefinition.scenarios", import.meta.url)),
);
