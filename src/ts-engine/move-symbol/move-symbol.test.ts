import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { readFile, fixtureTest as test } from '../../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../../domain/workspace-scope.js';
import { NodeFileSystem } from '../../ports/node-filesystem.js';
import { ProjectHost } from '../project/project-host.js';
import { tsMoveSymbol } from './move-symbol.js';

const TSCONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ['**/*.ts'] });

function makeScope(root: string): WorkspaceScope {
  return new WorkspaceScope(root, new NodeFileSystem());
}

describe('tsMoveSymbol', () => {
  describe('boundary skipping', () => {
    test('records importer outside the workspace boundary as skipped, not modified', async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'src/utils.ts': 'export function add(a: number, b: number): number { return a + b; }\n',
        'lib/consumer.ts': 'import { add } from "../src/utils";\nexport const r = add(1, 2);\n',
      });
      const scope = makeScope(path.join(dir, 'src'));
      const p = new ProjectHost();

      await tsMoveSymbol(
        p,
        path.join(dir, 'src/utils.ts'),
        'add',
        path.join(dir, 'src/helpers.ts'),
        scope,
      );

      expect(scope.skipped.some((f) => f.includes('consumer.ts'))).toBe(true);
      expect(scope.modified.some((f) => f.includes('consumer.ts'))).toBe(false);
      expect(readFile(dir, 'lib/consumer.ts')).toContain('../src/utils');
    });

    test('leaves a re-export outside the workspace boundary alone and records it as skipped', async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'src/a.ts': 'export const first = 1;\n',
        'lib/index.ts': 'export { first } from "../src/a";\n',
      });
      const scope = makeScope(path.join(dir, 'src'));

      await tsMoveSymbol(
        new ProjectHost(),
        path.join(dir, 'src/a.ts'),
        'first',
        path.join(dir, 'src/b.ts'),
        scope,
      );

      expect(scope.skipped).toEqual([path.join(dir, 'lib/index.ts')]);
      expect(scope.modified).toEqual([path.join(dir, 'src/a.ts'), path.join(dir, 'src/b.ts')]);
      expect(readFile(dir, 'lib/index.ts')).toBe('export { first } from "../src/a";\n');
    });

    test('records a star barrel outside the workspace boundary as skipped', async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'src/a.ts': 'export const first = 1;\n',
        'lib/index.ts': 'export * from "../src/a";\n',
      });
      const scope = makeScope(path.join(dir, 'src'));

      await tsMoveSymbol(
        new ProjectHost(),
        path.join(dir, 'src/a.ts'),
        'first',
        path.join(dir, 'src/b.ts'),
        scope,
      );

      expect(scope.skipped).toEqual([path.join(dir, 'lib/index.ts')]);
      expect(scope.modified).toEqual([path.join(dir, 'src/a.ts'), path.join(dir, 'src/b.ts')]);
      expect(readFile(dir, 'lib/index.ts')).toBe('export * from "../src/a";\n');
      expect(readFile(dir, 'src/a.ts')).toBe('export {};\n');
    });

    test('skipped includes dirty source file outside the workspace root', async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'lib/utils.ts': 'export function add(a: number, b: number): number { return a + b; }\n',
      });
      const scope = makeScope(path.join(dir, 'src'));
      const p = new ProjectHost();

      await tsMoveSymbol(
        p,
        path.join(dir, 'lib/utils.ts'),
        'add',
        path.join(dir, 'src/helpers.ts'),
        scope,
      );

      expect(scope.skipped.some((f) => f.includes('lib/utils.ts'))).toBe(true);
      expect(scope.modified.some((f) => f.includes('src/helpers.ts'))).toBe(true);
      expect(readFile(dir, 'lib/utils.ts')).toContain('add');
    });
  });

  describe('source import after move', () => {
    test('keeps a byte-order mark at the start of the file when prepending that import', async ({
      seedInlineFixture,
    }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'src/a.ts':
          "﻿export function Foo(): string { return 'foo'; }\nexport function Bar(): string { return Foo(); }\n",
        'src/dest.ts': '',
      });
      const srcPath = path.join(dir, 'src/a.ts');
      const scope = makeScope(dir);

      await tsMoveSymbol(new ProjectHost(), srcPath, 'Foo', path.join(dir, 'src/dest.ts'), scope);

      const bytes = fs.readFileSync(srcPath);
      expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
      expect(bytes.indexOf(Buffer.from([0xef, 0xbb, 0xbf]), 1)).toBe(-1);
    });
  });

  test("keeps the source's CRLF line endings in the source and the destination", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts':
        'export const base = 1;\r\n\r\nexport const first = base;\r\n\r\nexport const second = first;\r\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/a.ts')).toBe(
      'import { first } from "./b";\r\n\r\nexport const base = 1;\r\n\r\nexport const second = first;\r\n',
    );
    expect(readFile(dir, 'src/b.ts')).toBe(
      'import { base } from "./a";\r\n\r\nexport const first = base;\r\n',
    );
  });

  test.for([
    ['CRLF', 'LF', '\r\n', '\n'],
    ['LF', 'CRLF', '\n', '\r\n'],
  ])(
    "keeps each file's own line endings when moving from %s to %s",
    async ([, , sourceEol, destEol], { seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        'tsconfig.json': TSCONFIG,
        'src/a.ts': [
          'const base = 1;',
          '/**',
          ' * Doc.',
          ' */',
          'export const first = () => {',
          '  return base;',
          '};',
          'export const second = first;',
          '',
        ].join(sourceEol),
        'src/b.ts': ['export const kept = 1;', ''].join(destEol),
        'src/index.ts': ['export { first, second } from "./a";', ''].join(sourceEol),
      });

      await tsMoveSymbol(
        new ProjectHost(),
        path.join(dir, 'src/a.ts'),
        'first',
        path.join(dir, 'src/b.ts'),
        makeScope(dir),
      );

      expect(readFile(dir, 'src/a.ts').split(sourceEol)).toEqual([
        'import { first } from "./b";',
        '',
        'export const base = 1;',
        'export const second = first;',
        '',
      ]);
      expect(readFile(dir, 'src/b.ts').split(destEol)).toEqual([
        'import { base } from "./a";',
        '',
        'export const kept = 1;',
        '',
        '/**',
        ' * Doc.',
        ' */',
        'export const first = () => {',
        '  return base;',
        '};',
        '',
      ]);
      expect(readFile(dir, 'src/index.ts').split(sourceEol)).toEqual([
        'export { second } from "./a";',
        'export { first } from "./b";',
        '',
      ]);
    },
  );

  test('keeps the CRLF line endings of a star barrel', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const first = 1;\r\n\r\nexport const second = 2;\r\n',
      'src/index.ts': 'export * from "./a";\r\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/index.ts')).toBe(
      'export * from "./a";\r\nexport { first } from "./b";\r\n',
    );
  });

  test('keeps the CRLF line endings of a source the move leaves a statement in', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const first = 1;\r\n\r\nconsole.log("side effect");\r\n',
      'src/index.ts': 'export * from "./a";\r\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/a.ts')).toBe('console.log("side effect");\r\nexport {};\r\n');
  });

  test("keeps a destination's import of the name from a module that does not resolve", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const first = 1;\n',
      'src/b.ts': 'import { first } from "./missing";\n\nexport const kept = 1;\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/b.ts')).toBe(
      'import { first } from "./missing";\n\nexport const kept = 1;\n\nexport const first = 1;\n',
    );
  });

  test('moves a symbol out of a source holding an import that does not resolve', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'import { absent } from "./missing";\n\nexport const first = 1;\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/b.ts')).toBe('export const first = 1;\n');
  });

  test("keeps a destination's import of the name from a module that does not export it", async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const first = 1;\n',
      'src/legacy.ts': 'export const other = 1;\n',
      'src/b.ts': 'import { first } from "./legacy";\n\nexport const kept = 1;\n',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, 'src/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/b.ts')).toBe(
      'import { first } from "./legacy";\n\nexport const kept = 1;\n\nexport const first = 1;\n',
    );
  });

  test('moves a symbol between files the tsconfig does not include', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': '{"compilerOptions":{"strict":true},"include":["src/**/*.ts"]}',
      'src/keep.ts': 'export const kept = 1;\n',
      'lib/a.ts': 'export const first = 1;\n',
      'lib/b.ts': '',
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'lib/a.ts'),
      'first',
      path.join(dir, 'lib/b.ts'),
      makeScope(dir),
    );

    expect(readFile(dir, 'lib/b.ts')).toBe('export const first = 1;\n');
  });

  test('escapes a destination name holding a quote in the line a barrel gains', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const first = 1;\nexport const second = 2;\n',
      'src/index.ts': "export * from './a'\n",
    });

    await tsMoveSymbol(
      new ProjectHost(),
      path.join(dir, 'src/a.ts'),
      'first',
      path.join(dir, "src/it's.ts"),
      makeScope(dir),
    );

    expect(readFile(dir, 'src/index.ts')).toBe(
      "export * from './a'\nexport { first } from './it\\'s'\n",
    );
  });
});
