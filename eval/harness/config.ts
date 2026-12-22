export interface GatingModel {
  id: string;
  baseTrials: number;
}

export const GATING_MODELS: readonly GatingModel[] = [
  { id: "anthropic/claude-haiku-4.5", baseTrials: 3 },
  { id: "google/gemini-2.5-flash", baseTrials: 10 },
  { id: "openai/gpt-5.6-luna", baseTrials: 10 },
];

export interface ModelConfig {
  baseUrl: string;
  model: string;
  apiKey?: string;
  temperature?: number;
}

function parseTemperature(): number | undefined {
  const raw = process.env.WEAVER_EVAL_TEMPERATURE;
  if (raw === undefined || raw === "") {
    return undefined;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    throw new Error(`WEAVER_EVAL_TEMPERATURE must be a finite number, got "${raw}"`);
  }
  return parsed;
}

export function isCleanMode(): boolean {
  return process.env.WEAVER_EVAL_CLEAN === "1";
}

export function isHostClutterMode(): boolean {
  return process.env.WEAVER_EVAL_HOST_CLUTTER === "1";
}

export function modelConfig(): ModelConfig {
  return {
    baseUrl: process.env.WEAVER_EVAL_BASE_URL ?? "",
    model: process.env.WEAVER_EVAL_MODEL ?? "",
    apiKey: process.env.WEAVER_EVAL_API_KEY,
    temperature: parseTemperature(),
  };
}

export function formatRunHeader(baseTrialCount: number): string {
  const { model, temperature } = modelConfig();
  return (
    `eval run — model ${model} | trials ${baseTrialCount} | ` +
    `temperature ${temperature ?? "default"} | clean-mode ${isCleanMode() ? "on" : "off"} | ` +
    `clutter ${isHostClutterMode() ? "host" : "generic"}`
  );
}
