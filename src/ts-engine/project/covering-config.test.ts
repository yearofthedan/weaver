import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { fixtureTest as test } from '../../__testHelpers__/helpers.js';
import { ProjectHost } from './project-host.js';

function config(compilerOptions: Record<string, unknown>, rest: Record<string, unknown>) {
  return JSON.stringify({ compilerOptions: { strict: true, ...compilerOptions }, ...rest });
}

describe('ProjectHost.getTypeErrorsForFile', () => {
  test('reports nothing for a file whose config names a lib only 7.1 knows', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({ lib: ['es2026'] }, { include: ['src/**/*.ts'] }),
      'src/a.ts': 'export const m = new Map<string, number>();\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'src/a.ts'))?.map((d) => d.code)).toEqual([]);
  });

  test('reports diagnostics for a file the config lists', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({}, { include: ['src/**/*.ts'] }),
      'src/a.ts': 'export const x: number = "not a number";\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'src/a.ts'))?.map((d) => d.code)).toEqual([2322]);
  });

  test('reports diagnostics for a file the config reaches only through an import', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({}, { files: ['src/a.ts'] }),
      'src/a.ts': 'import { helper } from "./helper";\nexport const x: number = helper();\n',
      'src/helper.ts': 'export function helper(): number {\n  return "not a number";\n}\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'src/helper.ts'))?.map((d) => d.code)).toEqual([
      2322,
    ]);
  });

  test('returns null for a file no config covers', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({}, { include: ['src/**/*.ts'] }),
      'src/a.ts': 'export const x: number = 1;\n',
      'loose.ts': 'export const y: number = 2;\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'loose.ts'))).toBeNull();
  });

  test('a config naming the file beats an earlier config that only reaches it', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({ strict: false }, { include: ['src/**/*.ts'] }),
      'src/tsconfig.json': config({}, { files: ['a.ts'] }),
      'src/a.ts': 'import { helper } from "./helper";\nexport const x: number = helper("a");\n',
      'src/helper.ts': 'export function helper(label) {\n  return label;\n}\n',
    });
    const p = new ProjectHost();
    const helper = path.join(dir, 'src/helper.ts');

    expect(p.getTypeErrorsForFile(helper)?.map((d) => d.code)).toEqual([]);
  });

  test("a reference that names a folder resolves to that folder's tsconfig.json", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': JSON.stringify({ references: [{ path: './app' }] }),
      'app/tsconfig.json': config({}, { include: ['../src/**/*.ts'] }),
      'src/f.ts': 'export const x: number = 1;\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'src/f.ts'))?.map((d) => d.code)).toEqual([]);
  });

  test('lists a file unchecked when the config that reaches it through baseUrl is refused, though a later config reaches it', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config(
        { baseUrl: 'src', module: 'esnext', moduleResolution: 'bundler' },
        { files: ['src/a.ts'] },
      ),
      'tsconfig.test.json': config(
        { strict: false, module: 'esnext', moduleResolution: 'bundler' },
        { files: ['t.ts'] },
      ),
      'src/a.ts': "import { b } from 'lib/b';\nexport const x = b;\n",
      'src/lib/b.ts': 'export const b = 1;\nexport function f(y) { return y; }\n',
      't.ts': "import { b } from './src/lib/b';\nexport const x = b;\n",
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'src/lib/b.ts'))).toBeNull();
  });

  test('a file the first config does not reach is judged by a later config that does', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({}, { files: ['a.ts'] }),
      'tsconfig.test.json': config({}, { files: ['t.ts'] }),
      'a.ts': 'export const x: number = 1;\n',
      't.ts': 'import { helper } from "./helper";\nexport const y: number = helper();\n',
      'helper.ts': 'export function helper(): number {\n  return "not a number";\n}\n',
    });
    const p = new ProjectHost();

    expect(p.getTypeErrorsForFile(path.join(dir, 'helper.ts'))?.map((d) => d.code)).toEqual([2322]);
  });

  for (const signal of ['refreshFile', 'invalidateProject'] as const) {
    test(`after ${signal}, a config edited to name the file judges it`, async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': config({ strict: false }, { files: ['a.ts'] }),
        'tsconfig.strict.json': config({}, { files: ['t.ts'] }),
        'a.ts': 'import { helper } from "./helper";\nexport const x = helper("a");\n',
        't.ts': 'export const y = 1;\n',
        'helper.ts': 'export function helper(label) {\n  return label;\n}\n',
      });
      const p = new ProjectHost();
      const helper = path.join(dir, 'helper.ts');

      expect(p.getTypeErrorsForFile(helper)?.map((d) => d.code)).toEqual([]);

      await seedInlineFixture({ 'tsconfig.strict.json': config({}, { files: ['helper.ts'] }) });
      p[signal](helper);

      expect(p.getTypeErrorsForFile(helper)?.map((d) => d.code)).toEqual([7006]);
    });
  }

  test('a config edited to add a removed option lists the file unchecked, and removing it checks again', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': config({}, { files: ['a.ts'] }),
      'a.ts': 'export const x: number = 1;\n',
    });
    const p = new ProjectHost();
    const file = path.join(dir, 'a.ts');

    expect(p.getTypeErrorsForFile(file)?.map((d) => d.code)).toEqual([]);

    await seedInlineFixture({ 'tsconfig.json': config({ baseUrl: '.' }, { files: ['a.ts'] }) });
    p.refreshFile(file);

    expect(p.getTypeErrorsForFile(file)).toBeNull();

    await seedInlineFixture({ 'tsconfig.json': config({}, { files: ['a.ts'] }) });
    p.refreshFile(file);

    expect(p.getTypeErrorsForFile(file)?.map((d) => d.code)).toEqual([]);
  });

  test('checks a file whose config extends a FIFO instead of hanging on it', async ({
    dir,
    seedInlineFixture,
  }) => {
    const fifo = path.join(dir, 'base.json');
    execFileSync('mkfifo', [fifo]);
    const refusedIfRead = JSON.stringify({ compilerOptions: { baseUrl: '.' } });
    const writer = spawn(
      'timeout',
      ['10', 'sh', '-c', `while :; do printf '%s' '${refusedIfRead}' > '${fifo}'; done`],
      { stdio: 'ignore' },
    );
    await seedInlineFixture({
      'tsconfig.json': JSON.stringify({
        extends: './base.json',
        compilerOptions: { strict: true },
      }),
      'a.ts': 'export const x: number = "not a number";\n',
    });
    const p = new ProjectHost();

    try {
      expect(p.getTypeErrorsForFile(path.join(dir, 'a.ts'))?.map((d) => d.code)).toEqual([2322]);
    } finally {
      writer.kill();
      await once(writer, 'exit');
    }
  });
});
