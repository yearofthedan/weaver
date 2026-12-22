import * as path from "node:path";
import type { ToolCall } from "./call-model.js";
import { readFileOrThrow } from "./read-file.js";

const PROJECT_ROOT = path.resolve(import.meta.dirname, "../..");
const SKILLS_DIR = path.join(PROJECT_ROOT, ".claude/skills");

export const SKILL_NAMES = [
  "weaver-search-and-replace",
  "weaver-refactor",
  "weaver-code-inspection",
] as const;
export type SkillName = (typeof SKILL_NAMES)[number];

export interface SkillFrontmatter {
  name: string;
  description: string;
}

export function readSkillFile(skillName: string): string {
  const skillPath = path.join(SKILLS_DIR, skillName, "SKILL.md");
  return readFileOrThrow(
    skillPath,
    `Skill file not found: ${skillName} (expected at ${skillPath})`,
  );
}

function parseSkillFrontmatter(skillName: string): SkillFrontmatter {
  const content = readSkillFile(skillName);
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) {
    throw new Error(`Skill file has no valid frontmatter: ${skillName}`);
  }
  const frontmatter = match[1];
  const nameMatch = frontmatter.match(/^name:\s+(.+)$/m);
  const descMatch = frontmatter.match(/^description:\s+(.+)$/m);
  if (!nameMatch || !descMatch) {
    throw new Error(`Skill frontmatter missing name or description: ${skillName}`);
  }
  return { name: nameMatch[1].trim(), description: descMatch[1].trim() };
}

export function skillFrontmatters(): SkillFrontmatter[] {
  return SKILL_NAMES.map((skillName) => parseSkillFrontmatter(skillName));
}

export function skillLocation(name: string): string {
  return `.claude/skills/${name}/SKILL.md`;
}

export function classifySkillReach(
  call: ToolCall,
): { skill: SkillName; via: "load" | "tool" } | undefined {
  if (call.name === "Skill") {
    const requested = String(call.arguments.skill ?? "");
    const skill = SKILL_NAMES.find((name) => name === requested);
    return skill ? { skill, via: "load" } : undefined;
  }

  if (call.name === "Read") {
    const filePath = String(call.arguments.file ?? call.arguments.file_path ?? "");
    const skill = SKILL_NAMES.find((name) => filePath.endsWith(skillLocation(name)));
    return skill ? { skill, via: "load" } : undefined;
  }

  const normalized = call.name.toLowerCase().replace(/_/g, "-");
  const skill = SKILL_NAMES.find((name) => name === normalized);
  return skill ? { skill, via: "tool" } : undefined;
}

export function buildAvailableSkillsPrompt(): string {
  const entries = skillFrontmatters()
    .map(
      ({ name, description }) =>
        `<skill>\n<name>${name}</name>\n<description>${description}</description>\n<location>${skillLocation(name)}</location>\n</skill>`,
    )
    .join("\n");
  return (
    `<available_skills>\n${entries}\n</available_skills>\n\n` +
    "To use a skill, invoke it as a tool by name. Its instructions will be loaded into the conversation; follow them using your other tools (typically bash)."
  );
}

export function skillContext(skillNames: string[]): string {
  const bodies = skillNames.map((skillName) => readSkillFile(skillName));
  return bodies.join("\n\n---\n\n");
}
