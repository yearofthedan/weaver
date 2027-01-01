import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vite-plus/test';
import { fixtureTest as test } from '../../../__testHelpers__/helpers.js';
import { TsMorphEngine } from '../../../ts-engine/engine.js';
import { engineProvider } from './engine-provider.js';

const {
  getProjectEngine,
  invalidateAll,
  invalidateFile,
  markCheckStale,
  refreshWrittenFile,
  stopCheck,
  useFactory,
} = engineProvider;

const TSCONFIG = JSON.stringify({
  compilerOptions: {
    target: 'ES2022',
    module: 'NodeNext',
    moduleResolution: 'NodeNext',
    strict: true,
    noEmit: true,
  },
  include: ['src'],
});

describe('getProjectEngine', () => {
  it('answers two calls for the same daemon from one engine', async () => {
    const first = await getProjectEngine('/ws');

    expect(await getProjectEngine('/ws')).toBe(first);
    expect(first).toBeInstanceOf(TsMorphEngine);
  });

  it('builds a fresh engine once invalidateAll has dropped the loaded one', async () => {
    const first = await getProjectEngine('/ws');

    invalidateAll();

    expect(await getProjectEngine('/ws')).not.toBe(first);
  });
});

describe('invalidation of the loaded engine', () => {
  test('invalidateFile makes the next check read the file from disk', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const value: number = 1;\n',
    });
    const file = path.join(dir, 'src/a.ts');
    const engine = await getProjectEngine(dir);

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    invalidateFile(file);

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(1);
  });

  test('stopCheck makes the next check read from disk', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const value: number = 1;\n',
    });
    const file = path.join(dir, 'src/a.ts');
    const engine = await getProjectEngine(dir);

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    stopCheck();

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(1);
  });

  test('markCheckStale makes the next check read from disk', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const value: number = 1;\n',
    });
    const file = path.join(dir, 'src/a.ts');
    const engine = await getProjectEngine(dir);

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    markCheckStale();

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(1);
  });

  test('refreshWrittenFile keeps the diagnostic program the post-write check built', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': TSCONFIG,
      'src/a.ts': 'export const value: number = 1;\n',
    });
    const file = path.join(dir, 'src/a.ts');
    const engine = await getProjectEngine(dir);
    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const value: number = "not a number";\n');
    refreshWrittenFile(file);

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);
  });
});

describe('dropping the loaded engine', () => {
  it('stops its check before invalidateAll drops it', async () => {
    const engine = (await getProjectEngine('/ws')) as TsMorphEngine;
    const stop = vi.spyOn(engine, 'stopCheck');

    invalidateAll();

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('stops the engine it replaces when a factory is set', async () => {
    const engine = (await getProjectEngine('/ws')) as TsMorphEngine;
    const stop = vi.spyOn(engine, 'stopCheck');

    useFactory(async (workspaceRoot) => new TsMorphEngine(workspaceRoot));

    expect(stop).toHaveBeenCalledTimes(1);
  });
});

describe('invalidation with no engine loaded', () => {
  it('invalidateFile does nothing', () => {
    expect(() => invalidateFile('/some/file.ts')).not.toThrow();
  });

  it('refreshWrittenFile does nothing', () => {
    expect(() => refreshWrittenFile('/some/file.ts')).not.toThrow();
  });

  it('markCheckStale does nothing', () => {
    expect(() => markCheckStale()).not.toThrow();
  });

  it('stopCheck does nothing', () => {
    expect(() => stopCheck()).not.toThrow();
  });
});
