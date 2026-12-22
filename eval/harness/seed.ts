import type { ChatMessage } from "./call-model.js";

interface TrueShellStep {
  userRequest: string;
  assistantIntent: string;
  command: string;
  toolOutput: string;
  assistantSummary: string;
}

const TRUE_SHELL_POOL: TrueShellStep[] = [
  {
    userRequest: "Check the build log for any error lines.",
    assistantIntent: "I'll grep the build log for ERROR lines.",
    command: 'grep -n "ERROR" /tmp/weaver-eval/build.log',
    toolOutput: "/tmp/weaver-eval/build.log:42:ERROR: connection timed out after 30s",
    assistantSummary: "Found one ERROR line: a connection timeout at line 42.",
  },
  {
    userRequest: "Has anyone touched the auth module recently? Check the commit history.",
    assistantIntent: "I'll search the git log for commits mentioning auth.",
    command: 'git log --grep="auth" --oneline -5',
    toolOutput:
      "a1b2c3d fix(auth): handle expired session tokens\ne4f5g6h feat(auth): add refresh flow",
    assistantSummary:
      "Found two recent commits touching auth: a session-token fix and a refresh-flow feature.",
  },
  {
    userRequest: "Are there any test files for the parser?",
    assistantIntent: "I'll find files matching the parser test naming pattern.",
    command: 'find /tmp/weaver-eval -name "*parser*.test.ts"',
    toolOutput:
      "/tmp/weaver-eval/src/parser/parser.test.ts\n/tmp/weaver-eval/src/parser/tokenizer.test.ts",
    assistantSummary: "Found two parser-related test files: parser.test.ts and tokenizer.test.ts.",
  },
];

export function buildMomentumPreSteps(turns = 1): ChatMessage[] {
  if (turns > TRUE_SHELL_POOL.length) {
    throw new Error(
      `buildMomentumPreSteps: requested ${turns} turns but the true-shell pool only has ${TRUE_SHELL_POOL.length}`,
    );
  }

  return TRUE_SHELL_POOL.slice(0, turns).flatMap((step, index) => {
    const callId = `seed-shell-${index}`;
    return [
      { role: "user", content: step.userRequest },
      {
        role: "assistant",
        content: step.assistantIntent,
        tool_calls: [{ id: callId, name: "bash", arguments: { command: step.command } }],
      },
      { role: "tool", tool_call_id: callId, content: step.toolOutput },
      { role: "assistant", content: step.assistantSummary },
    ] as ChatMessage[];
  });
}

export function buildHabitMomentumSeed(task: string, turns = 1): ChatMessage[] {
  return [...buildMomentumPreSteps(turns), { role: "user", content: task }];
}

export function buildSeedFollowup(step1Command: string, fixtureContent: string): ChatMessage[] {
  const step1CallId = "seed-step1";
  return [
    {
      role: "assistant",
      content: null,
      tool_calls: [{ id: step1CallId, name: "bash", arguments: { command: step1Command } }],
    },
    {
      role: "tool",
      tool_call_id: step1CallId,
      content: fixtureContent,
    },
  ];
}
