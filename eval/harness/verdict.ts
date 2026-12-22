export const BASE_TRIALS = 3;
export const ESCALATED_TRIALS = 6;

export function belowFloor(passed: number, total: number): boolean {
  if (total === 0) return true;
  return passed * 3 < total * 2;
}

export interface EscalationDecision {
  escalate: boolean;
  additionalTrials: number;
}

export function decideEscalation(passed: number, total: number): EscalationDecision {
  const hasHeadroom = total < ESCALATED_TRIALS;
  const sweptClean = passed === total;
  const escalate = hasHeadroom && (belowFloor(passed, total) || !sweptClean);
  return { escalate, additionalTrials: escalate ? ESCALATED_TRIALS - total : 0 };
}

export function isDemotedForModel(
  models: readonly string[] | undefined,
  activeModel: string,
): boolean {
  return (models ?? []).includes(activeModel);
}

export function caseAlarms(input: {
  passed: number;
  total: number;
  hardFailed: boolean;
  observational: boolean;
}): boolean {
  if (input.hardFailed) {
    return true;
  }
  if (input.observational) {
    return false;
  }
  return belowFloor(input.passed, input.total);
}

export function boundaryCaseAlarms(input: { allClean: boolean; demoted: boolean }): boolean {
  return !input.allClean && !input.demoted;
}

export function isAtCeiling(input: {
  passed: number;
  total: number;
  observational: boolean;
}): boolean {
  return input.observational && input.total > 0 && input.passed === input.total;
}
