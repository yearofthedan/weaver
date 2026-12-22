import type { GatingModel } from "./config.js";

export interface GateRunPlan {
  modelId: string;
  trials: number;
  argv: string[];
}

export interface GatePlanOptions {
  trialsOverride?: string;
  extraArgv?: readonly string[];
}

function resolveTrials(model: GatingModel, trialsOverride: string | undefined): number {
  if (trialsOverride === undefined || trialsOverride === "") {
    return model.baseTrials;
  }
  const parsed = Number(trialsOverride);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new Error(`WEAVER_EVAL_TRIALS must be a positive integer, got "${trialsOverride}"`);
  }
  return parsed;
}

export function buildGatePlans(
  roster: readonly GatingModel[],
  options: GatePlanOptions = {},
): GateRunPlan[] {
  const extraArgv = options.extraArgv ?? [];
  return roster.map((model) => ({
    modelId: model.id,
    trials: resolveTrials(model, options.trialsOverride),
    argv: ["eval", "--disable-console-intercept", ...extraArgv],
  }));
}

const COST_LINE = /eval run cost — \$([\d.]+)/;

export function extractRunCost(output: string): number | undefined {
  const match = output.match(COST_LINE);
  return match ? Number.parseFloat(match[1]) : undefined;
}
