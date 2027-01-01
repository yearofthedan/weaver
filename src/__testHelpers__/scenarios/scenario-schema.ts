import { z } from 'zod';

const fixtureBody = z.object({
  description: z.string().optional(),
  files: z.record(z.string(), z.string()).default({}),
});

export type FixtureBody = z.infer<typeof fixtureBody>;

const files = z.record(z.string(), z.string()).default({});

const response = z.record(z.string(), z.unknown());

export function expandResponseSugar(written: Record<string, unknown>): Record<string, unknown> {
  if (written.typeErrors !== 'none') return written;
  const { typeErrors: _sugar, ...rest } = written;
  return {
    ...rest,
    typeErrors: [],
    typeErrorCount: 0,
    typeErrorsTruncated: false,
    filesNotTypeChecked: [],
  };
}

const step = z
  .record(z.string(), z.record(z.string(), z.unknown()))
  .refine((value) => Object.keys(value).length === 1, {
    error: (issue) =>
      `a step declares exactly one method, got: ${Object.keys(issue.input as object).join(', ')}`,
  });

export const scenario = z
  .object({
    name: z.string(),
    description: z.string().optional(),
    given: fixtureBody,
    when: z.array(step).min(1),
    // oxlint-disable-next-line unicorn/no-thenable -- `then` is the Given/When/Then vocabulary these files are written in; renaming it internally would put a mapping layer between the case file and the parsed object, and a scenario is never awaited so being thenable is inert.
    then: z.object({ response: response.optional(), files }),
  })
  .refine((value) => value.when.length > 1 || value.then.response !== undefined, {
    error: 'a single-step scenario must state the response a consumer receives',
  })
  .refine((value) => value.when.length === 1 || value.then.response === undefined, {
    error: "a multi-step scenario records the workspace, not one step's response",
  });

export type Scenario = z.infer<typeof scenario>;

export const scenarioFile = z.object({
  scenarios: z.array(scenario).min(1),
});

export type ScenarioFile = z.infer<typeof scenarioFile>;
