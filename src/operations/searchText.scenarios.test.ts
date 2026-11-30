import { fileURLToPath } from "node:url";
import { runScenarioFile } from "../__testHelpers__/scenarios/scenario-suite.js";

runScenarioFile(
  "searchText scenarios",
  fileURLToPath(new URL("./searchText.scenarios.yaml", import.meta.url)),
);
