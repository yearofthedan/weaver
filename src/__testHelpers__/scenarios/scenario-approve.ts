import * as fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { readScenarioMarkdown, writeThen } from './scenario-markdown.js';
import { caseFiles, type Run } from './scenario-runner.js';
import { expandResponseSugar, scenario } from './scenario-schema.js';

function collapseSugar(response: Record<string, unknown>): Record<string, unknown> {
  if (
    !Array.isArray(response.typeErrors) ||
    response.typeErrors.length > 0 ||
    response.typeErrorCount !== 0 ||
    response.typeErrorsTruncated !== false ||
    !Array.isArray(response.filesNotTypeChecked) ||
    response.filesNotTypeChecked.length > 0
  ) {
    return response;
  }
  const collapsed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(response)) {
    if (key === 'typeErrorCount' || key === 'typeErrorsTruncated' || key === 'filesNotTypeChecked')
      continue;
    collapsed[key] = key === 'typeErrors' ? 'none' : value;
  }
  return collapsed;
}

export function writeApprovedResponses(target: string, observed: Map<string, Run>): string[] {
  const written: string[] = [];

  for (const file of caseFiles(target)) {
    const text = fs.readFileSync(file, 'utf8');
    const parsed = scenario.parse(readScenarioMarkdown(text, file));
    const run = observed.get(parsed.name);
    if (run === undefined) continue;

    const stated = parsed.then.response;
    const response = run.response as Record<string, unknown>;
    const responseAgrees =
      stated === undefined || isDeepStrictEqual(expandResponseSugar(stated), response);
    if (responseAgrees && isDeepStrictEqual(parsed.then.files, run.tree)) continue;

    fs.writeFileSync(
      file,
      writeThen(text, file, {
        ...(stated === undefined ? {} : { response: collapseSugar(response) }),
        files: run.tree,
      }),
    );
    written.push(parsed.name);
  }

  return written;
}
