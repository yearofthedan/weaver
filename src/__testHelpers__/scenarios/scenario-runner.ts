import * as fs from "node:fs";
import * as path from "node:path";
import { type DispatchResponse, dispatchRequest } from "../../daemon/dispatcher.js";
import { OPERATION_SPECS, type OperationSpec } from "../../daemon/operation-specs.js";
import { resolveRelativePaths } from "../../utils/resolve-path-params.js";
import { readScenarioMarkdown } from "./scenario-markdown.js";
import {
  assertResponseMatches,
  assertStepSucceeded,
  assertTree,
  describeFailure,
  type Tree,
} from "./scenario-oracle.js";
import { type Scenario, type ScenarioFile, scenario } from "./scenario-schema.js";

const SPECS: Readonly<Record<string, OperationSpec | undefined>> = OPERATION_SPECS;

export function caseFiles(dir: string): string[] {
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "fixtures.md")
    .sort()
    .map((name) => path.join(dir, name));
}

export function loadScenarios(target: string): ScenarioFile {
  return {
    scenarios: caseFiles(target).map((file) =>
      scenario.parse(readScenarioMarkdown(fs.readFileSync(file, "utf8"), file)),
    ),
  };
}

export function readTree(root: string): Tree {
  const tree: Tree = {};
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const abs = path.join(entry.parentPath, entry.name);
    tree[path.relative(root, abs)] = fs.readFileSync(abs, "utf8");
  }
  return tree;
}

function seed(root: string, files: Record<string, string>): void {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content);
  }
}

function scrubRoot(root: string, value: DispatchResponse): unknown {
  const realRoot = fs.realpathSync(root);
  return JSON.parse(
    JSON.stringify(value).split(`${realRoot}/`).join("").split(`${root}/`).join(""),
  );
}

export interface Run {
  response: unknown;
  tree: Tree;
}

export async function executeScenario(
  scenario: Scenario,
  root: string,
  { approve = false }: { approve?: boolean } = {},
): Promise<Run> {
  seed(root, scenario.given.files);

  let last!: DispatchResponse;
  for (const step of scenario.when) {
    const [method, rawParams] = Object.entries(step)[0];
    const params = structuredClone(rawParams);
    const pathParams = SPECS[method]?.pathParams.map(([key]) => key) ?? [];
    resolveRelativePaths(params, pathParams, root);
    last = await dispatchRequest({ method, params }, root);
    if (scenario.then.response === undefined) {
      assertStepSucceeded(method, last);
    }
  }

  const response = scrubRoot(root, last);
  const tree = readTree(root);
  try {
    if (!approve) {
      assertTree(tree, scenario.then.files);

      if (scenario.then.response !== undefined) {
        assertResponseMatches(scenario.then.response, response);
      }
    }
  } catch (error) {
    throw describeFailure(error, scenario.description);
  }
  return { response, tree };
}
