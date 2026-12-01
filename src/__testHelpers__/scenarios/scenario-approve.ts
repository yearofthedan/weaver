import * as fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { isMap, isSeq, type Node, parseDocument, stringify, type YAMLMap } from "yaml";
import { readScenarioMarkdown, writeResponse } from "./scenario-markdown.js";
import { caseFiles } from "./scenario-runner.js";
import { expandResponseSugar, scenario } from "./scenario-schema.js";

function collapseSugar(response: Record<string, unknown>): Record<string, unknown> {
  if (
    !Array.isArray(response.typeErrors) ||
    response.typeErrors.length > 0 ||
    response.typeErrorCount !== 0 ||
    response.typeErrorsTruncated !== false
  ) {
    return response;
  }
  const collapsed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(response)) {
    if (key === "typeErrorCount" || key === "typeErrorsTruncated") continue;
    collapsed[key] = key === "typeErrors" ? "none" : value;
  }
  return collapsed;
}

function indentedBlock(value: unknown, valueIndent: string): string {
  const block = stringify(value, { indent: 2, lineWidth: 0 })
    .replace(/\n$/, "")
    .split("\n")
    .map((line, index) => (index === 0 ? line : valueIndent + line))
    .join("\n");
  return `${block}\n`;
}

export function writeApprovedResponses(target: string, observed: Map<string, unknown>): string[] {
  const files = fs.statSync(target).isDirectory() ? caseFiles(target) : [target];
  const written: string[] = [];

  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");

    if (file.endsWith(".md")) {
      const parsed = scenario.parse(readScenarioMarkdown(text, file));
      const response = observed.get(parsed.name);
      if (response === undefined) continue;
      const stated = parsed.then.response;
      if (stated !== undefined && isDeepStrictEqual(expandResponseSugar(stated), response))
        continue;
      fs.writeFileSync(
        file,
        writeResponse(text, file, collapseSugar(response as Record<string, unknown>)),
      );
      written.push(parsed.name);
      continue;
    }

    const doc = parseDocument(text);
    const scenarios = doc.get("scenarios");
    const cases = isSeq(scenarios)
      ? (scenarios.items as YAMLMap[])
      : isMap(doc.contents)
        ? [doc.contents]
        : [];
    const edits: { start: number; end: number; text: string }[] = [];

    for (const node of cases) {
      const name = String(node.get("name"));
      if (!observed.has(name)) continue;

      const block = node.getIn(["then", "response"], true) as Node | undefined;
      const blockRange = block?.range;
      const then = node.get("then", true);
      const firstKey = isMap(then) ? (then.items[0]?.key as Node | undefined) : undefined;
      const firstKeyRange = firstKey?.range;
      if (!blockRange || !firstKeyRange) continue;

      const response = observed.get(name) as Record<string, unknown>;
      const stated = block?.toJSON() as Record<string, unknown> | undefined;
      if (stated !== undefined && isDeepStrictEqual(expandResponseSugar(stated), response)) {
        continue;
      }

      const lineStart = text.lastIndexOf("\n", firstKeyRange[0] - 1) + 1;
      const valueIndent = `${text.slice(lineStart, firstKeyRange[0])}  `;

      edits.push({
        start: blockRange[0],
        end: blockRange[1],
        text: indentedBlock(collapseSugar(response), valueIndent),
      });
      written.push(name);
    }

    if (edits.length === 0) continue;

    let out = text;
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
    }
    fs.writeFileSync(file, out);
  }

  return written;
}
