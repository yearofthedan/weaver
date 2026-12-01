import * as fs from "node:fs";
import * as path from "node:path";
import { parse as parseYaml } from "yaml";
import { type DispatchResponse, dispatchRequest, pathParamsFor } from "../../daemon/dispatcher.js";
import { resolveRelativePaths } from "../../utils/resolve-path-params.js";
import { readFixturesMarkdown, readScenarioMarkdown } from "./scenario-markdown.js";
import {
  assertEffects,
  assertResponseMatches,
  assertStepSucceeded,
  describeFailure,
  type Tree,
} from "./scenario-oracle.js";
import {
  fixturesFile,
  resolveFixture,
  type Scenario,
  type ScenarioFile,
  scenario,
  scenarioFile,
} from "./scenario-schema.js";

function parseScenarios(text: string): ScenarioFile {
  return scenarioFile.parse(parseYaml(text));
}

export function caseFiles(dir: string): string[] {
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md") && name !== "fixtures.md")
    .sort()
    .map((name) => path.join(dir, name));
}

export function loadScenarios(target: string): ScenarioFile {
  if (!fs.statSync(target).isDirectory()) {
    return parseScenarios(fs.readFileSync(target, "utf8"));
  }
  const fixtures = path.join(target, "fixtures.md");
  return {
    fixtures: fs.existsSync(fixtures)
      ? fixturesFile.parse(readFixturesMarkdown(fs.readFileSync(fixtures, "utf8"), fixtures))
          .fixtures
      : {},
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

/**
 * Rewrite the temp root out of every path the response carries, at any depth.
 *
 * A resolved module path (e.g. a `node_modules` package reached through TypeScript's own
 * module resolution, which realpaths what it finds) can come back under the *resolved* form
 * of a symlinked temp dir — `/private/var/folders/...` rather than the `/var/folders/...`
 * `os.tmpdir()` hands back on macOS — so both forms of the root are stripped.
 */
function scrubRoot(root: string, value: DispatchResponse): unknown {
  const realRoot = fs.realpathSync(root);
  // Strip the resolved form first: it contains the unresolved form as a substring
  // whenever the two differ, so stripping in the other order leaves a dangling
  // "/private" (or equivalent) prefix behind instead of removing it.
  return JSON.parse(
    JSON.stringify(value).split(`${realRoot}/`).join("").split(`${root}/`).join(""),
  );
}

export async function executeScenario(
  scenario: Scenario,
  file: ScenarioFile,
  root: string,
  { approve = false }: { approve?: boolean } = {},
): Promise<unknown> {
  seed(root, resolveFixture(scenario.given, file.fixtures));
  const before = readTree(root);

  // `when` is `.min(1)`, so the loop below always assigns before anything reads this.
  let last!: DispatchResponse;
  for (const step of scenario.when) {
    const [method, rawParams] = Object.entries(step)[0];
    // Deep copy before resolving: the helper rewrites the values it resolves, descending into
    // arrays, and `rawParams` belongs to the parsed scenario file shared by the whole suite.
    const params = structuredClone(rawParams);
    resolveRelativePaths(params, pathParamsFor(method), root);
    last = await dispatchRequest({ method, params }, root);
    // A stated response says what to expect, failure included; a sequence has no such claim.
    if (scenario.then.response === undefined) {
      assertStepSucceeded(method, last);
    }
  }

  const response = scrubRoot(root, last);
  try {
    assertEffects(before, readTree(root), scenario.then.files);

    if (scenario.then.response !== undefined && !approve) {
      assertResponseMatches(scenario.then.response, response);
    }
  } catch (error) {
    throw describeFailure(error, scenario.description);
  }
  return response;
}
