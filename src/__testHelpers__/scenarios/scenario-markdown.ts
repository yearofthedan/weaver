import type { FixtureBody } from "./scenario-schema.js";

type EffectsInput = {
  moved: Record<string, string | { to: string; content: string }>;
  changed: Record<string, string>;
  unchanged: string[];
};

interface Fence {
  info: string;
  body: string;
}

interface Section {
  level: number;
  heading: string;
  prose: string[];
  fences: Fence[];
}

const FENCE = /^```(.*)$/;
const HEADING = /^(#{1,6})[ \t]+(.*)$/;
const EXTENDS = /^Extends:[ \t]*(\S+)[ \t]*$/;
const UNCHANGED = /^Unchanged:[ \t]*(.*)$/;
const MOVED = /^Moved:[ \t]*(\S+) -> (\S+)[ \t]*$/;
const RESPONSE_FENCE = "json";

function sectionsIn(text: string, path: string): Section[] {
  const root: Section = { level: 0, heading: "", prose: [], fences: [] };
  const sections: Section[] = [root];
  let current = root;
  let open: { info: string; line: number; body: string[] } | undefined;

  for (const [index, line] of text.split("\n").entries()) {
    if (open !== undefined) {
      if (FENCE.test(line)) {
        current.fences.push({ info: open.info, body: open.body.join("\n") });
        open = undefined;
      } else {
        open.body.push(line);
      }
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence !== null) {
      open = { info: fence[1].trim(), line: index, body: [] };
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading !== null) {
      current = { level: heading[1].length, heading: heading[2].trim(), prose: [], fences: [] };
      sections.push(current);
      continue;
    }
    current.prose.push(line);
  }

  if (open !== undefined) throw new Error(`${path}:${open.line + 1}: a code block is never closed`);
  return sections;
}

function proseOf(prose: string[]): string | undefined {
  const joined = prose
    .join("\n")
    .trim()
    .replace(/\s*\n\s*/g, " ");
  return joined === "" ? undefined : joined;
}

function extendsIn(prose: string[]): string | undefined {
  for (const line of prose) {
    const match = EXTENDS.exec(line);
    if (match !== null) return match[1];
  }
  return undefined;
}

function filesIn(section: Section, path: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const fence of section.fences) {
    const name = fence.info
      .split(/[ \t]+/)
      .slice(1)
      .join(" ");
    if (name === "") {
      throw new Error(
        `${path}: a block under \`## ${section.heading}\` names its file after the language, such as: ts src/a.ts`,
      );
    }
    if (files[name] !== undefined) throw new Error(`${path}: ${name} is given twice`);
    files[name] = `${fence.body}\n`;
  }
  return files;
}

function sectionNamed(sections: Section[], heading: string, path: string): Section {
  const found = sections.find((section) => section.level === 2 && section.heading === heading);
  if (found === undefined) throw new Error(`${path}: has no \`## ${heading}\` section`);
  return found;
}

function bodyOf(section: Section, path: string): FixtureBody {
  const description = proseOf(section.prose.filter((line) => !EXTENDS.test(line)));
  const named = extendsIn(section.prose);
  return {
    ...(description === undefined ? {} : { description }),
    ...(named === undefined ? {} : { extends: named }),
    files: filesIn(section, path),
  };
}

function methodOf(subcommand: string): string {
  return subcommand.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function stepsIn(section: Section, path: string): Record<string, Record<string, unknown>>[] {
  return section.fences.map((fence) => {
    if (fence.info !== "sh") {
      throw new Error(
        `${path}: a \`## When\` block holds a \`sh\` command, such as: weaver rename '{"file": "src/a.ts"}'`,
      );
    }
    const command = /^weaver[ \t]+(\S+)[ \t]+([\s\S]+)$/.exec(fence.body.trim());
    if (command === null) throw new Error(`${path}: a \`## When\` block holds one weaver command`);
    const params = command[2].replace(/^'(.*)'$/s, "$1");
    return { [methodOf(command[1])]: JSON.parse(params) as Record<string, unknown> };
  });
}

function outcomeIn(section: Section, path: string): { response?: unknown; files: EffectsInput } {
  const files: EffectsInput = { moved: {}, changed: {}, unchanged: [] };
  let response: unknown;

  for (const fence of section.fences) {
    if (fence.info === RESPONSE_FENCE) {
      response = JSON.parse(fence.body) as unknown;
      continue;
    }
    const name = fence.info
      .split(/[ \t]+/)
      .slice(1)
      .join(" ");
    if (name === "") {
      throw new Error(
        `${path}: a \`## Then\` block holds the response as a bare \`json\` block, or names its file after the language`,
      );
    }
    const moved = /^(\S+) -> (\S+)$/.exec(name);
    if (moved === null) {
      files.changed[name] = `${fence.body}\n`;
    } else {
      files.moved[moved[1]] = { to: moved[2], content: `${fence.body}\n` };
    }
  }

  for (const line of section.prose) {
    const unchanged = UNCHANGED.exec(line);
    if (unchanged !== null) {
      files.unchanged.push(
        ...unchanged[1]
          .split(",")
          .map((name) => name.trim())
          .filter((name) => name !== ""),
      );
    }
    const moved = MOVED.exec(line);
    if (moved !== null) files.moved[moved[1]] = moved[2];
  }

  return response === undefined ? { files } : { response, files };
}

export function readScenarioMarkdown(text: string, path: string): unknown {
  const sections = sectionsIn(text, path);
  const title = sections.find((section) => section.level === 1);
  if (title === undefined) throw new Error(`${path}: has no \`# <name>\` heading`);
  return {
    name: title.heading,
    description: proseOf(title.prose),
    given: bodyOf(sectionNamed(sections, "Given", path), path),
    when: stepsIn(sectionNamed(sections, "When", path), path),
    // biome-ignore lint/suspicious/noThenProperty: `then` is the Given/When/Then vocabulary these files are written in, and the parsed object is never awaited.
    then: outcomeIn(sectionNamed(sections, "Then", path), path),
  };
}

export function readFixturesMarkdown(
  text: string,
  path: string,
): { fixtures: Record<string, FixtureBody> } {
  const fixtures: Record<string, FixtureBody> = {};
  for (const section of sectionsIn(text, path)) {
    if (section.level === 1) fixtures[section.heading] = bodyOf(section, path);
  }
  return { fixtures };
}

export function writeResponse(
  text: string,
  path: string,
  response: Record<string, unknown>,
): string {
  const lines = text.split("\n");
  const heading = lines.findIndex((line) => /^##[ \t]+Then[ \t]*$/.test(line));
  if (heading === -1) throw new Error(`${path}: has no \`## Then\` section`);
  const body = JSON.stringify(response, null, 2).split("\n");

  const opening = lines.findIndex((line, index) => index > heading && line === "```json");
  if (opening === -1) {
    lines.splice(heading + 1, 0, "", "```json", ...body, "```");
    return lines.join("\n");
  }
  const closing = lines.findIndex((line, index) => index > opening && line === "```");
  if (closing === -1) throw new Error(`${path}:${opening + 1}: a code block is never closed`);
  lines.splice(opening + 1, closing - opening - 1, ...body);
  return lines.join("\n");
}
