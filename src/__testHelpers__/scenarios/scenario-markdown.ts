import type { FixtureBody } from './scenario-schema.js';

interface Fence {
  info: string;
  body: string;
  lines: number;
}

interface Section {
  level: number;
  heading: string;
  prose: string[];
  fences: Fence[];
}

const FENCE = /^```(.*)$/;
const HEADING = /^(#{1,6})[ \t]+(.*)$/;
const RESPONSE_FENCE = 'json';

function sectionsIn(text: string, path: string): Section[] {
  const root: Section = { level: 0, heading: '', prose: [], fences: [] };
  const sections: Section[] = [root];
  let current = root;
  let open: { info: string; line: number; body: string[] } | undefined;

  for (const [index, line] of text.split('\n').entries()) {
    if (open !== undefined) {
      if (FENCE.test(line)) {
        current.fences.push({
          info: open.info,
          body: open.body.join('\n'),
          lines: open.body.length,
        });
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
    .join('\n')
    .trim()
    .replace(/\s*\n\s*/g, ' ');
  return joined === '' ? undefined : joined;
}

function filesIn(section: Section, path: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const fence of section.fences) {
    const name = fence.info
      .split(/[ \t]+/)
      .slice(1)
      .join(' ');
    if (name === '') {
      throw new Error(
        `${path}: a block under \`## ${section.heading}\` names its file after the language, such as: ts src/a.ts`,
      );
    }
    if (files[name] !== undefined) throw new Error(`${path}: ${name} is given twice`);
    files[name] = fileContent(fence);
  }
  return files;
}

function sectionNamed(sections: Section[], heading: string, path: string): Section {
  const found = sections.find((section) => section.level === 2 && section.heading === heading);
  if (found === undefined) throw new Error(`${path}: has no \`## ${heading}\` section`);
  return found;
}

function bodyOf(section: Section, path: string): FixtureBody {
  const description = proseOf(section.prose);
  return {
    ...(description === undefined ? {} : { description }),
    files: filesIn(section, path),
  };
}

function methodOf(subcommand: string): string {
  return subcommand.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

function stepsIn(section: Section, path: string): Record<string, Record<string, unknown>>[] {
  return section.fences.map((fence) => {
    if (fence.info !== 'sh') {
      throw new Error(
        `${path}: a \`## When\` block holds a \`sh\` command, such as: weaver rename '{"file": "src/a.ts"}'`,
      );
    }
    const command = /^weaver[ \t]+(\S+)[ \t]+([\s\S]+)$/.exec(fence.body.trim());
    if (command === null) throw new Error(`${path}: a \`## When\` block holds one weaver command`);
    const params = command[2].replace(/^'(.*)'$/s, '$1');
    return { [methodOf(command[1])]: JSON.parse(params) as Record<string, unknown> };
  });
}

function outcomeIn(
  section: Section,
  path: string,
): { response?: unknown; files: Record<string, string> } {
  const files: Record<string, string> = {};
  let response: unknown;

  for (const fence of section.fences) {
    if (fence.info === RESPONSE_FENCE) {
      response = JSON.parse(fence.body) as unknown;
      continue;
    }
    const name = fence.info
      .split(/[ \t]+/)
      .slice(1)
      .join(' ');
    if (name === '') {
      throw new Error(
        `${path}: a \`## Then\` block holds the response as a bare \`json\` block, or names its file after the language`,
      );
    }
    if (files[name] !== undefined) throw new Error(`${path}: ${name} is given twice`);
    files[name] = fileContent(fence);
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
    given: bodyOf(sectionNamed(sections, 'Given', path), path),
    when: stepsIn(sectionNamed(sections, 'When', path), path),
    // oxlint-disable-next-line unicorn/no-thenable -- `then` is the Given/When/Then vocabulary these files are written in, and the parsed object is never awaited.
    then: outcomeIn(sectionNamed(sections, 'Then', path), path),
  };
}

function fileContent(fence: Fence): string {
  return fence.lines === 0 ? '' : `${fence.body}\n`;
}

function fenced(info: string, body: string): string {
  return `\`\`\`${info}\n${body}\n\`\`\``;
}

function fencedFile(info: string, content: string): string {
  return content === '' ? `\`\`\`${info}\n\`\`\`` : fenced(info, content.replace(/\n$/, ''));
}

function languageOf(name: string): string {
  const extension = name.split('.').pop() ?? '';
  return extension === '' || extension === name ? 'text' : extension;
}

export function writeThen(
  text: string,
  path: string,
  then: { response?: unknown; files: Record<string, string> },
): string {
  const lines = text.split('\n');
  const heading = lines.findIndex((line) => /^##[ \t]+Then[ \t]*$/.test(line));
  if (heading === -1) throw new Error(`${path}: has no \`## Then\` section`);

  const blocks: string[] = [];
  if (then.response !== undefined) {
    blocks.push(fenced(RESPONSE_FENCE, JSON.stringify(then.response, null, 2)));
  }
  for (const [name, content] of Object.entries(then.files).sort(([a], [b]) => a.localeCompare(b))) {
    blocks.push(fencedFile(`${languageOf(name)} ${name}`, content));
  }

  const stated = lines
    .slice(0, heading + 1)
    .join('\n')
    .replace(/\n+$/, '');
  return `${stated}\n\n${blocks.join('\n\n')}\n`;
}
