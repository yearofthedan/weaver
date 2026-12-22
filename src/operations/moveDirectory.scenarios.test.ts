import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "moveDirectory scenarios",
  fileURLToPath(new URL("./moveDirectory.scenarios", import.meta.url)),
);
