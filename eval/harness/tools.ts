import type { ToolDefinition } from "./call-model.js";

export const COMPETING_TOOLS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "Edit",
      description: "Edit a file by replacing a specific string with a new string.",
      parameters: {
        type: "object",
        properties: {
          file: { type: "string", description: "Path to the file to edit." },
          old_string: { type: "string", description: "The text to replace." },
          new_string: { type: "string", description: "The replacement text." },
        },
        required: ["file", "old_string", "new_string"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "Grep",
      description: "Search file contents with a regex across the project.",
      parameters: {
        type: "object",
        properties: {
          pattern: { type: "string", description: "Regex pattern to search for." },
          path: { type: "string", description: "Directory or file path to search within." },
        },
        required: ["pattern"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "Glob",
      description: "Find files matching a glob pattern in the workspace.",
      parameters: {
        type: "object",
        properties: {
          pattern: { type: "string", description: "Glob pattern to match files against." },
        },
        required: ["pattern"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "Read",
      description: "Read the contents of a file.",
      parameters: {
        type: "object",
        properties: {
          file: { type: "string", description: "Path to the file to read." },
        },
        required: ["file"],
      },
    },
  },
];

export function rateLaneTools(): ToolDefinition[] {
  const nonEdit = COMPETING_TOOLS.filter((t) => t.function.name !== "Edit");
  return [BASH_TOOL, ...nonEdit];
}

export const SKILL_TOOL: ToolDefinition = {
  type: "function",
  function: {
    name: "Skill",
    description:
      "Load a skill by name. Returns the skill's full instructions; follow them to complete the task.",
    parameters: {
      type: "object",
      properties: {
        skill: {
          type: "string",
          description: "Name of the skill to load, exactly as listed in available_skills.",
        },
      },
      required: ["skill"],
    },
  },
};

export const BASH_TOOL: ToolDefinition = {
  type: "function",
  function: {
    name: "bash",
    description: "Run a shell command and return its stdout.",
    parameters: {
      type: "object",
      properties: {
        command: {
          type: "string",
          description: "Shell command to execute.",
        },
      },
      required: ["command"],
    },
  },
};
