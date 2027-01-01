import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { FIXTURES, fixtureTest as test } from '../__testHelpers__/helpers.js';
import { TsMorphEngine } from './engine.js';

describe('TsMorphEngine', () => {
  it('implements Engine interface shape', () => {
    const p = new TsMorphEngine();
    expect(typeof p.resolveOffset).toBe('function');
    expect(typeof p.getReferencesAtPosition).toBe('function');
    expect(typeof p.getDefinitionAtPosition).toBe('function');
    expect(typeof p.readFile).toBe('function');
    expect(typeof p.rename).toBe('function');
    expect(typeof p.moveFile).toBe('function');
    expect(typeof p.moveSymbol).toBe('function');
    expect(typeof p.moveDirectory).toBe('function');
    expect(typeof p.deleteFile).toBe('function');
  });

  test('refreshWrittenFile re-reads the project and keeps the program the check built', async ({
    seedNamedFixture,
  }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const p = new TsMorphEngine();
    const file = path.join(dir, 'src/utils.ts');
    expect((await p.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, "// banner\nexport const x: number = 'not-a-number';\n");
    p.refreshWrittenFile(file);

    expect(p.resolveOffset(file, 2, 14)).toBe(23);
    expect((await p.getTypeErrors(file))?.errorCount).toBe(0);

    p.refreshFile(file);

    expect((await p.getTypeErrors(file))?.errorCount).toBe(1);
  });

  test('markCheckStale makes the next check read from disk', async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const engine = new TsMorphEngine(dir);
    const file = path.join(dir, 'src/utils.ts');

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const greetUser: number = "not a number";\n');
    engine.markCheckStale();

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(1);
  });

  test('stopCheck makes the next check read from disk', async ({ seedNamedFixture }) => {
    const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
    const engine = new TsMorphEngine(dir);
    const file = path.join(dir, 'src/utils.ts');

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(0);

    fs.writeFileSync(file, 'export const greetUser: number = "not a number";\n');
    engine.stopCheck();

    expect((await engine.getTypeErrors(file))?.errorCount).toBe(1);
  });
});
