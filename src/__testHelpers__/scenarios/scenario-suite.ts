import { afterAll, describe } from 'vite-plus/test';
import { fixtureTest as test } from '../helpers.js';
import { writeApprovedResponses } from './scenario-approve.js';
import { executeScenario, loadScenarios, type Run } from './scenario-runner.js';

export function runScenarioFile(name: string, filePath: string): void {
  const named = new Set((process.env.WEAVER_APPROVE ?? '').split('\n').filter(Boolean));
  if (named.size > 0 && !named.has(filePath)) {
    throw new Error(`WEAVER_APPROVE names no scenario file this run plays: ${filePath}`);
  }
  const approving = named.size > 0;

  const file = loadScenarios(filePath);
  const observed = new Map<string, Run>();

  describe(name, () => {
    for (const scenario of file.scenarios) {
      test(scenario.name, async ({ dir }) => {
        const run = await executeScenario(scenario, dir, { approve: approving });
        if (approving) observed.set(scenario.name, run);
      });
    }

    if (approving) {
      afterAll(() => {
        const written = writeApprovedResponses(filePath, observed);
        if (written.length > 0) {
          console.log(`recorded ${written.length} response(s) in ${filePath}`);
        }
      });
    }
  });
}
