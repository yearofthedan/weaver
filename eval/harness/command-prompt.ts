import { SKILL_NAMES, skillContext } from "./context.js";

export const skillContent = skillContext([...SKILL_NAMES]);

export function commandPrompt(task: string): string {
  return `${skillContent}\n\n---\n\nTask: ${task}\n\nUse the bash tool to make a single call that accomplishes this task.`;
}
