import * as fs from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { isMap, type Node, parseDocument, stringify, type YAMLMap, type YAMLSeq } from "yaml";
import { expandResponseSugar } from "./scenario-schema.js";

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

export function writeApprovedResponses(filePath: string, observed: Map<string, unknown>): string[] {
  const text = fs.readFileSync(filePath, "utf8");
  const scenarios = parseDocument(text).get("scenarios") as YAMLSeq<Node> | undefined;
  if (scenarios === undefined) throw new Error(`${filePath}: has no scenarios`);

  const edits: { start: number; end: number; text: string }[] = [];
  const written: string[] = [];

  for (const node of scenarios.items as YAMLMap[]) {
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

  if (edits.length === 0) return [];

  let out = text;
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  }
  fs.writeFileSync(filePath, out);
  return written;
}
