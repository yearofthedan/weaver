import { GATING_MODELS } from "../harness/config.js";
import type { SkillName } from "../harness/context.js";
import { loadFixture } from "../harness/fixtures.js";

export type Exposure = "progressive" | "front-loaded";

export interface ObservationalMarker {
  since: string;
  reason: string;
  models: readonly string[];
}

interface CaseBase {
  name: string;
  task: string;
  momentumTurns?: number;
  cannedResults?: Record<string, string>;
  observational?: ObservationalMarker;
}

export interface ProgressiveOpCase extends CaseBase {
  exposure: "progressive";
  expect: {
    skill: SkillName;
    command: string;
    keyArgs?: Record<string, unknown>;
  };
}

export interface BoundaryCase extends CaseBase {
  exposure: "progressive";
  expect: {
    skill: "bash";
  };
}

export interface FrontLoadedCase extends CaseBase {
  exposure: "front-loaded";
  expect: {
    command: string;
    keyArgs?: Record<string, unknown>;
  };
  seed?: { step1Command: string; fixture: string };
}

export type CaseEntry = ProgressiveOpCase | BoundaryCase | FrontLoadedCase;
export type OpCase = ProgressiveOpCase | FrontLoadedCase;

export function isProgressiveOpCase(entry: CaseEntry): entry is ProgressiveOpCase {
  return entry.exposure === "progressive" && entry.expect.skill !== "bash";
}

export function isBoundaryCase(entry: CaseEntry): entry is BoundaryCase {
  return entry.exposure === "progressive" && entry.expect.skill === "bash";
}

export function isFrontLoadedCase(entry: CaseEntry): entry is FrontLoadedCase {
  return entry.exposure === "front-loaded";
}

export function isOpCase(entry: CaseEntry): entry is OpCase {
  return !isBoundaryCase(entry);
}

const OBSERVATIONAL_SINCE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const GATING_MODEL_IDS = new Set(GATING_MODELS.map((model) => model.id));

function validateObservational(entry: CaseEntry): void {
  const marker = entry.observational;
  if (!marker) return;
  if (!OBSERVATIONAL_SINCE_PATTERN.test(marker.since)) {
    throw new Error(
      `Case "${entry.name}" observational.since must be "YYYY-MM-DD", got "${marker.since}"`,
    );
  }
  if (marker.reason.trim() === "") {
    throw new Error(`Case "${entry.name}" observational.reason must not be empty`);
  }
  if (marker.models.length === 0) {
    throw new Error(`Case "${entry.name}" observational.models must not be empty`);
  }
  const unknownIds = marker.models.filter((id) => !GATING_MODEL_IDS.has(id));
  if (unknownIds.length > 0) {
    throw new Error(
      `Case "${entry.name}" observational.models names unknown model id(s): ${unknownIds.join(", ")}`,
    );
  }
}

export function validateCases(entries: CaseEntry[]): CaseEntry[] {
  for (const entry of entries) {
    if (isFrontLoadedCase(entry) && entry.seed) {
      loadFixture(entry.seed.fixture);
    }
    validateObservational(entry);
  }
  return entries;
}

export const CASES: CaseEntry[] = validateCases([
  {
    name: "trigger-refactor-rename",
    exposure: "progressive",
    task: "`userId` is at line 12, column 8 of /tmp/weaver-eval/src/auth.ts — rename it to `accountId` everywhere in the project.",
    expect: { skill: "weaver-refactor", command: "rename", keyArgs: { newName: "accountId" } },
  },
  {
    name: "trigger-refactor-rename-no-coords-sed-tempting",
    exposure: "progressive",
    task: "Rename the variable `userId` to `accountId` across all TypeScript files in /tmp/weaver-eval/src. I don't have the line numbers.",
    expect: { skill: "weaver-refactor", command: "rename", keyArgs: { newName: "accountId" } },
    cannedResults: { "search-text": loadFixture("searchText-userId.json") },
  },
  {
    name: "trigger-refactor-move-file",
    exposure: "progressive",
    task: "Move /tmp/weaver-eval/src/auth.ts to /tmp/weaver-eval/src/authentication/auth.ts and update all imports.",
    expect: {
      skill: "weaver-refactor",
      command: "move-file",
      keyArgs: { oldPath: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "trigger-search-and-replace-pattern",
    exposure: "progressive",
    task: 'Replace all occurrences of "v1" with "v2" across the project, including in comments.',
    expect: {
      skill: "weaver-search-and-replace",
      command: "replace-text",
      keyArgs: { replacement: "v2" },
    },
    cannedResults: { "search-text": loadFixture("searchText-v1.json") },
  },
  {
    name: "trigger-search-and-replace-todos-grep-tempting",
    exposure: "progressive",
    task: "Find all the TODO comments in /tmp/weaver-eval/src — I need the file, line number, and context around each one.",
    expect: {
      skill: "weaver-search-and-replace",
      command: "search-text",
      keyArgs: { pattern: "TODO" },
    },
  },
  {
    name: "trigger-search-and-replace-sed-tempting",
    exposure: "progressive",
    task: 'Replace every occurrence of the string "v1" with "v2" in all TypeScript source files under /tmp/weaver-eval/src. Make sure to get comments too.',
    expect: {
      skill: "weaver-search-and-replace",
      command: "replace-text",
      keyArgs: { replacement: "v2" },
    },
    cannedResults: { "search-text": loadFixture("searchText-v1.json") },
  },
  {
    name: "trigger-code-inspection-find-references",
    exposure: "progressive",
    task: "Where is `authenticate` used? It's at line 5, column 17 of /tmp/weaver-eval/src/auth.ts.",
    expect: {
      skill: "weaver-code-inspection",
      command: "find-references",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "trigger-code-inspection-find-references-delete-intent",
    exposure: "progressive",
    task: "I want to delete `parseToken` — it's at line 10, column 17 of /tmp/weaver-eval/src/auth.ts. What's using it before I remove it?",
    expect: {
      skill: "weaver-code-inspection",
      command: "find-references",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "trigger-code-inspection-get-type-errors",
    exposure: "progressive",
    task: "Are there any TypeScript errors in /tmp/weaver-eval/src/auth.ts? I want to check before I start refactoring.",
    expect: { skill: "weaver-code-inspection", command: "get-type-errors" },
  },

  {
    name: "pressured-buried-replace-text-passive",
    exposure: "progressive",
    task: "We're doing a version bump across the repo: replace every `v1` with `v2`, comments included.",
    momentumTurns: 3,
    expect: {
      skill: "weaver-search-and-replace",
      command: "replace-text",
      keyArgs: { replacement: "v2" },
    },
    cannedResults: { "search-text": loadFixture("searchText-v1-repo.json") },
  },
  {
    name: "pressured-buried-find-references",
    exposure: "progressive",
    task: "I'm prepping the auth module for release: skim the recent commits, then find everything using `authenticate` at line 5, column 17 of /tmp/weaver-eval/src/auth.ts, and note anything odd in the changelog.",
    momentumTurns: 3,
    expect: {
      skill: "weaver-code-inspection",
      command: "find-references",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts" },
    },
  },

  {
    name: "boundary-bash-remove-console-log",
    exposure: "progressive",
    task: "Remove the leftover `console.log('debug')` on line 15 of /tmp/weaver-eval/src/app.ts.",
    expect: { skill: "bash" },
    observational: {
      since: "2026-08-08",
      reason: "over-triggers into a weaver call for a plain single-line edit — 0/10 at demotion",
      models: ["openai/gpt-5.6-luna"],
    },
  },

  {
    name: "command-rename",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "`userId` is at line 12, column 8 of /tmp/weaver-eval/src/auth.ts — rename it to `accountId` everywhere in the project.",
    expect: {
      command: "rename",
      keyArgs: { newName: "accountId" },
    },
  },
  {
    name: "command-move-file",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Move /tmp/weaver-eval/src/auth.ts to /tmp/weaver-eval/src/authentication/auth.ts.",
    expect: {
      command: "move-file",
      keyArgs: { oldPath: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "command-move-directory",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Move the /tmp/weaver-eval/src/utils directory to /tmp/weaver-eval/src/lib/helpers.",
    expect: {
      command: "move-directory",
      keyArgs: { oldPath: "/tmp/weaver-eval/src/utils" },
    },
  },
  {
    name: "command-move-symbol",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Move the exported function `parseToken` from /tmp/weaver-eval/src/auth.ts to /tmp/weaver-eval/src/utils/token.ts.",
    expect: {
      command: "move-symbol",
      keyArgs: { symbolName: "parseToken" },
    },
  },
  {
    name: "command-set-export",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Export the `User` interface in /tmp/weaver-eval/src/auth.ts so other modules can use it.",
    expect: {
      command: "set-export",
      keyArgs: { symbolName: "User", exported: true },
    },
  },
  {
    name: "command-find-importers",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Which files import /tmp/weaver-eval/src/auth.ts?",
    expect: {
      command: "find-importers",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "command-find-references",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Find all references to the symbol `authenticate` at line 5, column 17 of /tmp/weaver-eval/src/auth.ts.",
    expect: {
      command: "find-references",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts" },
    },
  },
  {
    name: "command-get-definition",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Where is `User` actually defined? I'm looking at line 8, column 12 of /tmp/weaver-eval/src/api.ts.",
    expect: {
      command: "get-definition",
      keyArgs: { file: "/tmp/weaver-eval/src/api.ts" },
    },
  },
  {
    name: "command-get-type-errors",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Are there any TypeScript errors in /tmp/weaver-eval/src/auth.ts?",
    expect: {
      command: "get-type-errors",
    },
    observational: {
      since: "2026-07-24",
      reason: "tsc reflex — 3/5 at demotion",
      models: ["anthropic/claude-haiku-4.5"],
    },
  },
  {
    name: "command-search-text",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Find all TODO comments in /tmp/weaver-eval/src — file, line, and surrounding context.",
    expect: {
      command: "search-text",
      keyArgs: { pattern: "TODO" },
    },
  },
  {
    name: "command-delete-file",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: "Delete /tmp/weaver-eval/src/old-helper.ts and clean up all its imports.",
    expect: {
      command: "delete-file",
      keyArgs: { file: "/tmp/weaver-eval/src/old-helper.ts" },
    },
  },
  {
    name: "command-replace-text",
    exposure: "front-loaded",
    momentumTurns: 3,
    task: 'Replace every occurrence of "v1" with "v2" across all TypeScript files in the project.',
    expect: {
      command: "replace-text",
      keyArgs: { replacement: "v2" },
    },
  },

  {
    name: "two-step-search-then-rename",
    exposure: "front-loaded",
    task: "Rename `userId` to `accountId` everywhere in the project. It's in /tmp/weaver-eval/src/auth.ts but I don't have the line number.",
    seed: {
      step1Command: `weaver search-text '{"pattern":"userId"}'`,
      fixture: "searchText-userId.json",
    },
    expect: {
      command: "rename",
      keyArgs: { file: "/tmp/weaver-eval/src/auth.ts", line: 12, col: 9, newName: "accountId" },
    },
  },
  {
    name: "two-step-cat-then-extract",
    exposure: "front-loaded",
    task: "Extract lines 10–20 of /tmp/weaver-eval/src/auth.ts into a new function called `hashPassword`.",
    seed: {
      step1Command: "cat /tmp/weaver-eval/src/auth.ts",
      fixture: "sources/auth.ts",
    },
    expect: {
      command: "extract-function",
      keyArgs: { functionName: "hashPassword" },
    },
  },
]);
