import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("..", import.meta.url));

const usage = "usage: pnpm test:approve <src/operations/*.scenarios.test.ts>...";

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error(usage);
  process.exit(2);
}

const testFiles = args.map((arg) => path.resolve(arg));
const scenarioFiles = testFiles.map((test) => {
  const base = test.replace(/\.test\.ts$/, "");
  const directory = fs.existsSync(base) && fs.statSync(base).isDirectory();
  const target = directory ? base : `${base}.yaml`;
  if (!base.endsWith(".scenarios") || !fs.existsSync(target)) {
    console.error(`not a scenario test file: ${test}\n${usage}`);
    process.exit(2);
  }
  return target;
});

const run = spawnSync("pnpm", ["exec", "vitest", "run", ...testFiles], {
  cwd: repo,
  stdio: "inherit",
  env: { ...process.env, WEAVER_APPROVE: scenarioFiles.join("\n") },
});

process.exit(run.status ?? 1);
