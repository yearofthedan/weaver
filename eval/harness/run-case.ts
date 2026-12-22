import type { CaseEntry } from "../cases/cases.js";
import { type AgenticResult, type ModelStep, runAgenticLoop } from "./agentic-loop.js";
import { buildTrialConfig } from "./case-lane.js";
import { decideEscalation } from "./verdict.js";

export async function runTrial(c: CaseEntry, step: ModelStep): Promise<AgenticResult> {
  return runAgenticLoop({ ...buildTrialConfig(c), step });
}

export interface CaseRun {
  trials: AgenticResult[];
  hardFailed: boolean;
}

export async function runCaseTrials(
  c: CaseEntry,
  step: ModelStep,
  baseTrials: number,
): Promise<CaseRun> {
  const trials: AgenticResult[] = [];
  for (let i = 0; i < baseTrials; i++) {
    trials.push(await runTrial(c, step));
  }

  const passed = trials.filter((t) => t.matched).length;
  const { additionalTrials } = decideEscalation(passed, trials.length);
  for (let i = 0; i < additionalTrials; i++) {
    trials.push(await runTrial(c, step));
  }

  return { trials, hardFailed: trials.some((t) => t.failedAtStep !== undefined) };
}
