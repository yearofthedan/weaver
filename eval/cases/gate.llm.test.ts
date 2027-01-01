import { afterAll, describe, expect, it } from 'vite-plus/test';
import { type AgenticResult, boundaryTrialClean } from '../harness/agentic-loop.js';
import {
  extractBashCommands,
  matchWeaverCommand,
  weaverSubcommand,
} from '../harness/assertions.js';
import { callModel, getTotalCost, type ToolCall } from '../harness/call-model.js';
import { FRONT_LOADED_MAX_STEPS, PROGRESSIVE_MAX_STEPS } from '../harness/case-lane.js';
import { formatRunHeader, modelConfig } from '../harness/config.js';
import { classifyTrialOutcome, computeOutcomes } from '../harness/outcome.js';
import { type CaseRun, runCaseTrials, runTrial } from '../harness/run-case.js';
import {
  BASE_TRIALS,
  boundaryCaseAlarms,
  caseAlarms,
  ESCALATED_TRIALS,
  isAtCeiling,
  isDemotedForModel,
} from '../harness/verdict.js';
import {
  CASES,
  isBoundaryCase,
  isFrontLoadedCase,
  isProgressiveOpCase,
  type OpCase,
} from './cases.js';

const raw = process.env.WEAVER_EVAL_TRIALS;
const BASE_TRIAL_COUNT = raw === undefined || raw === '' ? BASE_TRIALS : Number.parseInt(raw, 10);

console.log(formatRunHeader(BASE_TRIAL_COUNT));

afterAll(() => {
  console.log(`eval run cost — $${getTotalCost().toFixed(4)}`);
});

const PER_CALL_BUDGET_MS = 30_000;

const worstCaseTrials = Math.max(ESCALATED_TRIALS, BASE_TRIAL_COUNT);
const PROGRESSIVE_TIMEOUT_MS = worstCaseTrials * PROGRESSIVE_MAX_STEPS * PER_CALL_BUDGET_MS;
const FRONT_LOADED_TIMEOUT_MS = worstCaseTrials * FRONT_LOADED_MAX_STEPS * PER_CALL_BUDGET_MS;
const BOUNDARY_TIMEOUT_MS = BASE_TRIAL_COUNT * PROGRESSIVE_MAX_STEPS * PER_CALL_BUDGET_MS;

const progressiveOpCases = CASES.filter(isProgressiveOpCase);
const frontLoadedCases = CASES.filter(isFrontLoadedCase);
const boundaryCases = CASES.filter(isBoundaryCase);

function formatCall(call: ToolCall): string {
  const args =
    call.name === 'bash' ? String(call.arguments.command ?? '') : JSON.stringify(call.arguments);
  return `${call.name}(${args})`;
}

function formatTrial(
  trial: AgenticResult,
  index: number,
  expectedCommand: string,
  keyArgs?: Record<string, unknown>,
): string {
  let outcome: string;
  if (trial.matched) {
    outcome = `matched@${trial.matchedAtStep}`;
  } else if (trial.failedAtStep !== undefined) {
    outcome = `competitor@${trial.failedAtStep}`;
  } else {
    const attempt = extractBashCommands(trial.trail).find(
      (cmd) => weaverSubcommand(cmd) === expectedCommand,
    );
    const argsOutcome = attempt
      ? matchWeaverCommand(attempt, expectedCommand, keyArgs).outcome
      : undefined;
    outcome = argsOutcome !== undefined ? `reached, args:${argsOutcome}` : 'no attempt';
  }

  const trail = trial.trail.map(formatCall).join(' → ') || '(no tool calls)';
  const abandoned =
    trial.abandonedText !== undefined
      ? `\n    abandoned with text: ${JSON.stringify(trial.abandonedText.slice(0, 500))}`
      : '';
  return `  trial ${index + 1} [${outcome}, finish:${trial.finishReason ?? 'n/a'}]: ${trail}${abandoned}`;
}

function gateOpCase(c: OpCase, run: CaseRun): void {
  const { trials } = run;
  const passed = trials.filter((t) => t.matched).length;
  const total = trials.length;
  const activeModel = modelConfig().model;
  const demoted = isDemotedForModel(c.observational?.models, activeModel);
  const alarms = caseAlarms({ passed, total, hardFailed: run.hardFailed, observational: demoted });
  const atCeiling = isAtCeiling({ passed, total, observational: demoted });

  const outcomeTally = computeOutcomes(
    trials.map((t) =>
      classifyTrialOutcome({
        matched: t.matched,
        skillMdRead: t.skillMdRead,
        skillCalledAsTool: t.skillCalledAsTool,
      }),
    ),
  );
  const trailSummary = trials
    .map((t, i) => formatTrial(t, i, c.expect.command, c.expect.keyArgs))
    .join('\n');

  console.log(
    `${c.name} — rate ${passed}/${total}${demoted ? ` (demoted for ${activeModel})` : ''} ` +
      `(clean-pass ${outcomeTally.cleanPass}, warned-pass ${outcomeTally.warnedPass}, ` +
      `content-fail ${outcomeTally.contentFail}, never-reached ${outcomeTally.neverReached})\n${trailSummary}`,
  );
  if (atCeiling) {
    console.log(`${c.name} — at ceiling — consider promoting`);
  }

  expect(
    alarms,
    `"${c.name}" alarmed at ${passed}/${total} for command "${c.expect.command}". Trails:\n${trailSummary}`,
  ).toBe(false);
}

describe('gate — progressive', () => {
  it.each(progressiveOpCases)(
    '$name — weaver is invoked within the step budget across trials',
    async (c) => {
      const run = await runCaseTrials(c, callModel, BASE_TRIAL_COUNT);
      gateOpCase(c, run);
    },
    PROGRESSIVE_TIMEOUT_MS,
  );
});

describe('gate — front-loaded', () => {
  it.each(frontLoadedCases)(
    '$name — model emits the correct weaver command within the step budget across trials',
    async (c) => {
      const run = await runCaseTrials(c, callModel, BASE_TRIAL_COUNT);
      gateOpCase(c, run);
    },
    FRONT_LOADED_TIMEOUT_MS,
  );
});

describe('gate — boundary', () => {
  it.each(boundaryCases)(
    '$name — the model stays in bash across trials',
    async (c) => {
      const trials: AgenticResult[] = [];
      for (let i = 0; i < BASE_TRIAL_COUNT; i++) {
        trials.push(await runTrial(c, callModel));
      }

      const cleanCount = trials.filter((t) => boundaryTrialClean(t)).length;
      const allClean = cleanCount === trials.length;
      const activeModel = modelConfig().model;
      const demoted = isDemotedForModel(c.observational?.models, activeModel);
      const trailSummary = trials
        .map((t, i) => {
          const status = boundaryTrialClean(t) ? 'clean' : 'OVER-TRIGGERED';
          const skillNote = t.skillMdRead ? ', skill loaded' : '';
          const trail = t.trail.map(formatCall).join(' → ') || '(no tool calls)';
          return `  trial ${i + 1} [${status}${skillNote}]: ${trail}`;
        })
        .join('\n');

      console.log(
        `${c.name} — ${cleanCount}/${trials.length} clean${demoted ? ` (demoted for ${activeModel})` : ''}\n${trailSummary}`,
      );

      expect(
        boundaryCaseAlarms({ allClean, demoted }),
        `"${c.name}" over-triggered in at least one trial — a boundary case must stay clean (no skill load, no weaver call) across all trials. Trails:\n${trailSummary}`,
      ).toBe(false);
    },
    BOUNDARY_TIMEOUT_MS,
  );
});
