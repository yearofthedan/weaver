import { type ModelConfig, modelConfig } from "./config.js";

const MAX_TOKENS = 4096;
const REQUEST_TIMEOUT_MS = 60_000;
const MAX_TIMEOUT_ATTEMPTS = 2;

export interface ChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolCall {
  id?: string;
  name: string;
  arguments: Record<string, unknown>;
  invalidArguments?: string;
}

export interface ModelResponse {
  toolCalls: ToolCall[];
  text: string;
  finishReason?: string;
  cost?: number;
}

let totalCost = 0;

export function getTotalCost(): number {
  return totalCost;
}

export function resetCostTracking(): void {
  totalCost = 0;
}

function toWireMessage(message: ChatMessage): Record<string, unknown> {
  if (!message.tool_calls) {
    return { ...message };
  }
  return {
    ...message,
    tool_calls: message.tool_calls.map((tc, i) => ({
      id: tc.id ?? `call_${i}`,
      type: "function",
      function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
    })),
  };
}

function isTransientTimeout(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "name" in err &&
    (err as { name?: unknown }).name === "TimeoutError"
  );
}

async function sendOnce(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  config: ModelConfig,
): Promise<ModelResponse> {
  const { baseUrl, model, apiKey, temperature } = config;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      messages: messages.map(toWireMessage),
      tools: tools.length > 0 ? tools : undefined,
      temperature,
      max_tokens: MAX_TOKENS,
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Model server returned ${response.status}: ${body}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message: {
        content: string | null;
        tool_calls?: Array<{
          id?: string;
          type: string;
          function: { name: string; arguments: string };
        }> | null;
      };
      finish_reason?: string | null;
    }>;
    usage?: { cost?: number };
  };

  const choice = data.choices?.[0];
  const message = choice?.message;
  if (!message) {
    throw new Error(`Model server returned no choices: ${JSON.stringify(data)}`);
  }

  const toolCalls: ToolCall[] = (message.tool_calls ?? []).map((tc) => {
    try {
      return {
        id: tc.id,
        name: tc.function.name,
        arguments: JSON.parse(tc.function.arguments) as Record<string, unknown>,
      };
    } catch {
      return {
        id: tc.id,
        name: tc.function.name,
        arguments: {},
        invalidArguments: tc.function.arguments,
      };
    }
  });

  return {
    toolCalls,
    text: message.content ?? "",
    finishReason: choice.finish_reason ?? undefined,
    cost: data.usage?.cost,
  };
}

export async function callModel(
  messages: ChatMessage[],
  tools: ToolDefinition[],
  config: ModelConfig = modelConfig(),
): Promise<ModelResponse> {
  for (let attempt = 1; ; attempt++) {
    try {
      const result = await sendOnce(messages, tools, config);
      if (result.cost !== undefined) {
        totalCost += result.cost;
      }
      return result;
    } catch (err) {
      if (isTransientTimeout(err) && attempt < MAX_TIMEOUT_ATTEMPTS) continue;
      throw err;
    }
  }
}
