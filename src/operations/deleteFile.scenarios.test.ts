import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "deleteFile scenarios",
  fileURLToPath(new URL("./deleteFile.scenarios", import.meta.url)),
);
