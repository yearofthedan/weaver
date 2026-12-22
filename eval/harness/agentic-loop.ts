import { extractBashCommands, isAnyWeaverInvocation, weaverSubcommand } from "./assertions.js";
import type { ChatMessage, ModelResponse, ToolCall, ToolDefinition } from "./call-model.js";

const CANNED_RESULTS: Record<string, string> = {
  Edit: "Edit applied.",
  Grep: "src/auth.ts:12:  userId\nsrc/api.ts:8:  userId",
  Glob: "src/auth.ts\nsrc/api.ts",
  Read: "export function authenticate(userId: string) { /* ... */ }",
  bash: "src/auth.ts\nsrc/api.ts\nsrc/utils.ts",
};

const NEUTRAL_WEAVER_RESULT = "No results for this call.";

export function cannedToolResult(call: ToolCall, caseResults?: Record<string, string>): string {
  if (call.name === "bash") {
    const command = typeof call.arguments.command === "string" ? call.arguments.command : "";
    const subcommand = weaverSubcommand(command);
    if (subcommand !== undefined) {
      return caseResults?.[subcommand] ?? NEUTRAL_WEAVER_RESULT;
    }
    return caseResults?.bash ?? CANNED_RESULTS.bash;
  }

  const result = caseResults?.[call.name] ?? CANNED_RESULTS[call.name];
  if (result === undefined) {
    throw new Error(`No canned result for tool "${call.name}"`);
  }
  return result;
}

export function resolveCannedResult(
  call: ToolCall,
  declaredToolNames: readonly string[],
  caseResults?: Record<string, string>,
): string {
  if (!declaredToolNames.includes(call.name)) {
    return `Error: no such tool "${call.name}". Available tools: ${declaredToolNames.join(", ")}.`;
  }
  return cannedToolResult(call, caseResults);
}

export type ModelStep = (
  messages: ChatMessage[],
  tools: ToolDefinition[],
) => Promise<ModelResponse>;

export interface AgenticResult {
  matched: boolean;
  matchedAtStep?: number;
  failedAtStep?: number;
  trail: ToolCall[];
  steps: number;
  skillMdRead: boolean;
  readTurn?: number;
  skillCalledAsTool: boolean;
  abandonedText?: string;
  finishReason?: string;
}

export interface AgenticLoopParams {
  messages: ChatMessage[];
  tools: ToolDefinition[];
  matches: (call: ToolCall) => boolean;
  hardFails?: (call: ToolCall) => boolean;
  isSkillMdRead: (call: ToolCall) => boolean;
  isSkillCalledAsTool?: (call: ToolCall) => boolean;
  maxSteps: number;
  step: ModelStep;
  cannedResultFor: (call: ToolCall) => string;
}

export async function runAgenticLoop(params: AgenticLoopParams): Promise<AgenticResult> {
  const {
    tools,
    matches,
    hardFails,
    isSkillMdRead,
    isSkillCalledAsTool,
    maxSteps,
    step,
    cannedResultFor,
  } = params;
  const messages = [...params.messages];
  const trail: ToolCall[] = [];
  let skillMdRead = false;
  let readTurn: number | undefined;
  let skillCalledAsTool = false;

  const isToolStyleReach = (call: ToolCall): boolean => isSkillCalledAsTool?.(call) ?? false;
  const isNavigationCall = (call: ToolCall): boolean =>
    isSkillMdRead(call) || isToolStyleReach(call);

  const debug = process.env.WEAVER_EVAL_DEBUG === "1";

  const resultTextFor = (call: ToolCall): string =>
    call.invalidArguments === undefined
      ? cannedResultFor(call)
      : `Error: arguments for tool "${call.name}" were not valid JSON: ${call.invalidArguments}`;

  const echoTurn = (text: string, calls: ToolCall[], turn: number): void => {
    const withIds = calls.map((call, i) =>
      call.id === undefined ? { ...call, id: `call_${turn}_${i}` } : call,
    );
    messages.push({ role: "assistant", content: text || null, tool_calls: withIds });
    for (const call of withIds) {
      const result = resultTextFor(call);
      if (debug) {
        console.error(`  ← ${call.name} result:\n${indent(truncate(result, 800))}`);
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: result });
    }
  };

  if (debug) {
    console.error("═══ initial prompt ═══");
    for (const message of messages) {
      const toolCalls = message.tool_calls
        ?.map((c) => `${c.name}(${JSON.stringify(c.arguments)})`)
        .join(", ");
      const body = message.content ?? (toolCalls ? `→ ${toolCalls}` : "");
      const label = message.tool_call_id ? `${message.role} ${message.tool_call_id}` : message.role;
      console.error(`\n[${label}]\n${indent(truncate(body, 4000))}`);
    }
  }

  let finishReason: string | undefined;

  for (let stepIndex = 1; stepIndex <= maxSteps; stepIndex++) {
    const response = await step(messages, tools);
    const calls = response.toolCalls;
    finishReason = response.finishReason;

    if (calls.length === 0) {
      return {
        matched: false,
        trail,
        steps: stepIndex,
        skillMdRead,
        readTurn,
        skillCalledAsTool,
        abandonedText: response.text,
        finishReason,
      };
    }

    if (debug) {
      const first = calls[0];
      const arg =
        first.name === "bash"
          ? String(first.arguments.command ?? "")
          : JSON.stringify(first.arguments);
      console.error(`\n─ step ${stepIndex} ─ model said: ${JSON.stringify(response.text)}`);
      console.error(`  → ${first.name}(${arg})`);
    }

    if (!skillMdRead && calls.some((c) => isNavigationCall(c))) {
      skillMdRead = true;
      readTurn = stepIndex;
    }
    if (!skillCalledAsTool && calls.some((c) => isToolStyleReach(c))) {
      skillCalledAsTool = true;
    }

    const operationCalls = calls.filter((c) => !isNavigationCall(c));

    trail.push(...operationCalls);

    if (operationCalls.some((c) => matches(c))) {
      return {
        matched: true,
        matchedAtStep: stepIndex,
        trail,
        steps: stepIndex,
        skillMdRead,
        readTurn,
        skillCalledAsTool,
        finishReason,
      };
    }

    if (hardFails !== undefined && operationCalls.some((c) => hardFails(c))) {
      return {
        matched: false,
        failedAtStep: stepIndex,
        trail,
        steps: stepIndex,
        skillMdRead,
        readTurn,
        skillCalledAsTool,
        finishReason,
      };
    }

    echoTurn(response.text, calls, stepIndex);
  }

  return {
    matched: false,
    trail,
    steps: maxSteps,
    skillMdRead,
    readTurn,
    skillCalledAsTool,
    finishReason,
  };
}

const truncate = (text: string, max: number): string =>
  text.length <= max ? text : `${text.slice(0, max)}… (${text.length - max} more chars)`;

const indent = (text: string): string =>
  text
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");

export function boundaryTrialClean(result: Pick<AgenticResult, "skillMdRead" | "trail">): boolean {
  if (result.skillMdRead) return false;
  return !extractBashCommands(result.trail).some((cmd) => isAnyWeaverInvocation(cmd));
}
