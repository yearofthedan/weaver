import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { readFile, fixtureTest as test } from '../../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../../domain/workspace-scope.js';
import { NodeFileSystem } from '../../ports/node-filesystem.js';
import { ProjectHost } from '../project/project-host.js';
import { tsMoveSymbol } from './move-symbol.js';

const TSCONFIG = JSON.stringify({
  compilerOptions: { strict: true },
  include: ['src/**/*.ts'],
});

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

describe('ProjectHost.moveSymbol fallback scan', () => {
  test('skips files already in scope.modified before moveSymbol is called', async ({
    seedInlineFixture,
  }) => {
    const originalConsumer = 'import { add } from "../src/utils";\nconsole.log(add(1, 2));\n';
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/utils.ts': 'export function add(a: number, b: number): number { return a + b; }\n',
      'tests/consumer.ts': originalConsumer,
    });
    const consumerPath = path.join(dir, 'tests/consumer.ts');

    const compiler = new ProjectHost();
    const scope = makeScope(dir);
    scope.recordModified(consumerPath);
    await tsMoveSymbol(
      compiler,
      path.join(dir, 'src/utils.ts'),
      'add',
      path.join(dir, 'src/helpers.ts'),
      scope,
    );

    expect(readFile(dir, 'tests/consumer.ts')).toBe(originalConsumer);
  });

  test('records nothing when no out-of-project files import the symbol', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/utils.ts': 'export function add(a: number, b: number): number { return a + b; }\n',
    });

    const compiler = new ProjectHost();
    const scope = makeScope(dir);
    await tsMoveSymbol(
      compiler,
      path.join(dir, 'src/utils.ts'),
      'add',
      path.join(dir, 'src/helpers.ts'),
      scope,
    );

    expect(scope.modified).not.toContain(undefined);
    expect(scope.skipped).toEqual([]);
    expect(scope.modified.every((f) => f.includes(dir))).toBe(true);
  });
});
