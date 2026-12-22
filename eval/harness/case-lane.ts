import {
  type BoundaryCase,
  type CaseEntry,
  type Exposure,
  type FrontLoadedCase,
  isBoundaryCase,
  isFrontLoadedCase,
  type ProgressiveOpCase,
} from "../cases/cases.js";
import { type AgenticLoopParams, resolveCannedResult } from "./agentic-loop.js";
import { matchesExpectedCommand } from "./assertions.js";
import type { ChatMessage, ToolCall } from "./call-model.js";
import {
  buildClutterSystemPrompt,
  buildHostToolUsePolicySection,
  buildToolUsePolicySection,
} from "./clutter.js";
import { commandPrompt } from "./command-prompt.js";
import { isCleanMode, isHostClutterMode } from "./config.js";
import { buildAvailableSkillsPrompt, classifySkillReach, readSkillFile } from "./context.js";
import { loadFixture } from "./fixtures.js";
import { isMutatingCompetitor } from "./grade.js";
import { buildHabitMomentumSeed, buildMomentumPreSteps, buildSeedFollowup } from "./seed.js";
import { BASH_TOOL, rateLaneTools, SKILL_TOOL } from "./tools.js";

export const PROGRESSIVE_MAX_STEPS = 6;
export const FRONT_LOADED_MAX_STEPS = 3;

export function seedForCase(c: CaseEntry): ChatMessage[] {
  return buildHabitMomentumSeed(c.task, isCleanMode() ? 0 : (c.momentumTurns ?? 1));
}

function toolUsePolicy(): string {
  return isHostClutterMode() ? buildHostToolUsePolicySection() : buildToolUsePolicySection();
}

export function systemPromptFor(exposure: Exposure): string {
  const clutter = isCleanMode() ? "" : buildClutterSystemPrompt(toolUsePolicy());
  if (exposure !== "progressive") return clutter;
  return clutter ? `${clutter}\n\n${buildAvailableSkillsPrompt()}` : buildAvailableSkillsPrompt();
}

function systemMessage(exposure: Exposure): ChatMessage[] {
  const content = systemPromptFor(exposure);
  return content ? [{ role: "system", content }] : [];
}

function resolveProgressiveCannedResult(
  call: ToolCall,
  declaredToolNames: readonly string[],
  caseResults?: Record<string, string>,
): string {
  const reach = classifySkillReach(call);
  if (reach !== undefined) {
    return readSkillFile(reach.skill);
  }
  if (call.name === "Skill") {
    return `Error: unknown skill "${String(call.arguments.skill ?? "")}".`;
  }
  return resolveCannedResult(call, declaredToolNames, caseResults);
}

function frontLoadedTaskMessages(c: FrontLoadedCase): ChatMessage[] {
  const momentum = isCleanMode() ? [] : buildMomentumPreSteps(c.momentumTurns ?? 1);
  const taskMessage: ChatMessage = { role: "user", content: commandPrompt(c.task) };
  if (!c.seed) {
    return [...momentum, taskMessage];
  }
  const followup = buildSeedFollowup(c.seed.step1Command, loadFixture(c.seed.fixture));
  return [...momentum, taskMessage, ...followup];
}

function buildProgressiveConfig(
  c: ProgressiveOpCase | BoundaryCase,
): Omit<AgenticLoopParams, "step"> {
  const tools = [SKILL_TOOL, ...rateLaneTools()];
  const declaredToolNames = tools.map((t) => t.function.name);
  const messages: ChatMessage[] = [...systemMessage("progressive"), ...seedForCase(c)];
  const isSkillMdRead = (call: ToolCall) => classifySkillReach(call)?.via === "load";
  const isSkillCalledAsTool = (call: ToolCall) => classifySkillReach(call)?.via === "tool";
  const cannedResultFor = (call: ToolCall) =>
    resolveProgressiveCannedResult(call, declaredToolNames, c.cannedResults);

  if (isBoundaryCase(c)) {
    return {
      messages,
      tools,
      matches: () => false,
      isSkillMdRead,
      isSkillCalledAsTool,
      maxSteps: PROGRESSIVE_MAX_STEPS,
      cannedResultFor,
    };
  }

  const { command, keyArgs } = c.expect;
  return {
    messages,
    tools,
    matches: (call) => matchesExpectedCommand(call, command, keyArgs),
    hardFails: (call) => isMutatingCompetitor(call, command),
    isSkillMdRead,
    isSkillCalledAsTool,
    maxSteps: PROGRESSIVE_MAX_STEPS,
    cannedResultFor,
  };
}

function buildFrontLoadedConfig(c: FrontLoadedCase): Omit<AgenticLoopParams, "step"> {
  const tools = [BASH_TOOL];
  const declaredToolNames = tools.map((t) => t.function.name);
  const messages: ChatMessage[] = [...systemMessage("front-loaded"), ...frontLoadedTaskMessages(c)];
  const { command, keyArgs } = c.expect;

  return {
    messages,
    tools,
    matches: (call) => matchesExpectedCommand(call, command, keyArgs),
    hardFails: (call) => isMutatingCompetitor(call, command),
    isSkillMdRead: () => false,
    maxSteps: FRONT_LOADED_MAX_STEPS,
    cannedResultFor: (call) => resolveCannedResult(call, declaredToolNames, c.cannedResults),
  };
}

export function buildTrialConfig(c: CaseEntry): Omit<AgenticLoopParams, "step"> {
  return isFrontLoadedCase(c) ? buildFrontLoadedConfig(c) : buildProgressiveConfig(c);
}
