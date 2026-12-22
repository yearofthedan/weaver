import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "extractFunction scenarios",
  fileURLToPath(new URL("./extractFunction.scenarios", import.meta.url)),
);
