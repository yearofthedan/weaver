import type { ToolCall } from "./call-model.js";

const PATH_KEY_ARGS = new Set(["oldPath", "newPath", "file", "sourceFile", "destFile"]);

export type CommandOutcome = "correct" | "wrong-tool" | "wrong-args";

export interface WeaverCommandMatch {
  matched: boolean;
  outcome: CommandOutcome;
  reason?: string;
}

export function isAnyWeaverInvocation(command: string): boolean {
  return /^(?:npx\s+|pnpm\s+exec\s+)?weaver\s+\S+/.test(command);
}

export function weaverSubcommand(command: string): string | undefined {
  const match = command.match(/^(?:npx\s+|pnpm\s+exec\s+)?weaver\s+(\S+)/);
  return match?.[1];
}

export function extractBashCommands(toolCalls: ToolCall[]): string[] {
  return toolCalls
    .filter((tc) => tc.name === "bash")
    .map((tc) => {
      const cmd = tc.arguments.command;
      return typeof cmd === "string" ? cmd : "";
    })
    .flatMap((cmd) => cmd.split(/\s*&&\s*/))
    .map((cmd) => cmd.trim())
    .filter((cmd) => cmd.length > 0);
}

export function matchWeaverCommand(
  command: string,
  subcommand: string,
  keyArgs?: Record<string, unknown>,
): WeaverCommandMatch {
  const { matched, reason } = classifyCommand(command, subcommand, keyArgs);
  const outcome: CommandOutcome = matched
    ? "correct"
    : weaverSubcommand(command) === subcommand
      ? "wrong-args"
      : "wrong-tool";
  return reason === undefined ? { matched, outcome } : { matched, outcome, reason };
}

export function matchesExpectedCommand(
  call: ToolCall,
  expectedCommand: string,
  keyArgs?: Record<string, unknown>,
): boolean {
  return extractBashCommands([call]).some(
    (cmd) => matchWeaverCommand(cmd, expectedCommand, keyArgs).matched,
  );
}

function classifyCommand(
  command: string,
  subcommand: string,
  keyArgs: Record<string, unknown> | undefined,
): { matched: boolean; reason?: string } {
  const pattern = /^(?:npx\s+|pnpm\s+exec\s+)?weaver\s+(\S+)\s+(['"])([\s\S]*)\2\s*$/;
  const m = command.match(pattern);

  if (!m) {
    if (/weaver/.test(command)) {
      return {
        matched: false,
        reason: `weaver attempted but command format not recognised: ${command}`,
      };
    }
    return {
      matched: false,
      reason: `no weaver attempt — command does not invoke weaver: ${command}`,
    };
  }

  const [, actualSubcommand, quote, jsonText] = m;

  if (actualSubcommand !== subcommand) {
    return {
      matched: false,
      reason: `wrong subcommand: expected "${subcommand}", got "${actualSubcommand}"`,
    };
  }

  const parsed = parseJsonArgument(jsonText, quote);
  if (parsed === undefined) {
    return {
      matched: false,
      reason: `weaver attempted but JSON malformed: ${jsonText}`,
    };
  }

  if (keyArgs) {
    for (const [key, expected] of Object.entries(keyArgs)) {
      if (!(key in parsed)) {
        return {
          matched: false,
          reason: `missing key arg "${key}" in ${JSON.stringify(parsed)}`,
        };
      }
      const argMatches = PATH_KEY_ARGS.has(key)
        ? pathArgMatches(expected, parsed[key])
        : parsed[key] === expected;
      if (!argMatches) {
        return {
          matched: false,
          reason: `wrong key arg value for "${key}": expected ${JSON.stringify(expected)}, got ${JSON.stringify(parsed[key])}`,
        };
      }
    }
  }

  return { matched: true };
}

function pathArgMatches(expected: unknown, actual: unknown): boolean {
  if (typeof expected !== "string" || typeof actual !== "string") {
    return expected === actual;
  }
  return expected === actual || expected.endsWith(`/${actual}`);
}

function parseJsonArgument(jsonText: string, quote: string): Record<string, unknown> | undefined {
  try {
    return JSON.parse(jsonText) as Record<string, unknown>;
  } catch {
    if (quote !== '"') {
      return undefined;
    }
  }
  try {
    return JSON.parse(jsonText.replace(/\\"/g, '"')) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}
