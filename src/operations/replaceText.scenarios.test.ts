import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "replaceText scenarios",
  fileURLToPath(new URL("./replaceText.scenarios", import.meta.url)),
);
