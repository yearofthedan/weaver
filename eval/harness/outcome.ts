export type TrialOutcome = "clean-pass" | "warned-pass" | "content-fail" | "never-reached";

export function classifyTrialOutcome(input: {
  matched: boolean;
  skillMdRead: boolean;
  skillCalledAsTool: boolean;
}): TrialOutcome {
  const { matched, skillMdRead, skillCalledAsTool } = input;
  if (matched) {
    return skillCalledAsTool ? "warned-pass" : "clean-pass";
  }
  return skillMdRead ? "content-fail" : "never-reached";
}

export interface OutcomeTally {
  cleanPass: number;
  warnedPass: number;
  contentFail: number;
  neverReached: number;
  total: number;
}

export function computeOutcomes(outcomes: TrialOutcome[]): OutcomeTally {
  const tally: OutcomeTally = {
    cleanPass: 0,
    warnedPass: 0,
    contentFail: 0,
    neverReached: 0,
    total: outcomes.length,
  };
  for (const outcome of outcomes) {
    switch (outcome) {
      case "clean-pass":
        tally.cleanPass += 1;
        break;
      case "warned-pass":
        tally.warnedPass += 1;
        break;
      case "content-fail":
        tally.contentFail += 1;
        break;
      case "never-reached":
        tally.neverReached += 1;
        break;
    }
  }
  return tally;
}
