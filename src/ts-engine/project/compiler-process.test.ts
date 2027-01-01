import * as fs from 'node:fs';
import * as path from 'node:path';
import { API } from 'typescript/sync';
import { describe, expect, vi } from 'vite-plus/test';
import { fixtureTest as test } from '../../__testHelpers__/helpers.js';
import { CompilerProcess } from './compiler-process.js';
import { findTsConfigsForFile, type TsConfigCandidate } from './ts-config-candidates.js';

const CONFIG = JSON.stringify({ compilerOptions: { strict: true }, include: ['**/*.ts'] });

interface ProcessChild {
  exitCode: number | null;
  signalCode: string | null;
  kill(signal?: string): boolean;
  once(event: string, listener: () => void): void;
}

// workaround: typescript 7.1.2 sync API exposes neither its child process nor the child's exit; remove when API reports either.
function childOf(api: API): ProcessChild {
  const internals = api as unknown as { client?: { channel?: { child?: ProcessChild } } };
  const child = internals.client?.channel?.child;
  if (!child) throw new Error('the API child process is not reachable');
  return child;
}

function candidateFor(dir: string, file: string, config = 'tsconfig.json'): TsConfigCandidate {
  const candidate = findTsConfigsForFile(path.join(dir, file)).find(
    (c) => c.path === path.join(dir, config),
  );
  if (!candidate) throw new Error(`no ${config} candidate for ${file}`);
  return candidate;
}

describe('CompilerProcess', () => {
  interface FakeChild {
    exitCode: number | null;
    signalCode: string | null;
    on(event: 'error', listener: (error: Error) => void): void;
  }

  function fakeApi(calls: string[], programCodes: number[]): { api: API; child: FakeChild } {
    const child: FakeChild = { exitCode: null, signalCode: null, on: () => {} };
    const api = {
      client: { channel: { child } },
      parseConfigFile: () => {
        calls.push('parseConfigFile');
        return { fileNames: [], options: {} };
      },
      createProgram: () => {
        calls.push('createProgram');
        return {
          getProgramDiagnostics: () => programCodes.map((code) => ({ code })),
          getSourceFileMetadata: () => ({}),
          getSemanticDiagnostics: () => {
            calls.push('getSemanticDiagnostics');
            return [];
          },
          dispose: () => {
            calls.push('dispose');
          },
        };
      },
      close: () => calls.push('close'),
    } as unknown as API;
    return { api, child };
  }

  function fakeCompiler(programCodes: number[] = []) {
    const made: Array<{ calls: string[]; child: FakeChild }> = [];
    const compiler = new CompilerProcess({
      createApi: () => {
        const calls: string[] = [];
        const { api, child } = fakeApi(calls, programCodes);
        made.push({ calls, child });
        return api;
      },
    });
    return { compiler, made };
  }

  const CANDIDATE: TsConfigCandidate = {
    path: '/proj/tsconfig.json',
    options: {},
    fileNames: [],
    useWalkParse: false,
  };

  function askFake(compiler: CompilerProcess) {
    return compiler.ask(CANDIDATE, (program) =>
      program.getSourceFileMetadata('/proj/a.ts') === undefined
        ? null
        : program.getSemanticDiagnostics('/proj/a.ts'),
    );
  }

  test('two configs answer from the new text after one markStale', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': JSON.stringify({ compilerOptions: { strict: true }, files: ['a.ts'] }),
      'tsconfig.b.json': JSON.stringify({ compilerOptions: { strict: true }, files: ['b.ts'] }),
      's.ts': 'export const n = 1;\n',
      'a.ts': "import { n } from './s';\nexport const x: number = n;\n",
      'b.ts': "import { n } from './s';\nexport const x: number = n;\n",
    });
    const compiler = new CompilerProcess({ cwd: dir });
    const a = candidateFor(dir, 'a.ts');
    const b = candidateFor(dir, 'b.ts', 'tsconfig.b.json');

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'a.ts')).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(
      compiler.ask(b, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'b.ts')).map((d) => d.code),
      ),
    ).toEqual([]);

    fs.writeFileSync(path.join(dir, 's.ts'), "export const n = 's';\n");
    compiler.markStale();

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'a.ts')).map((d) => d.code),
      ),
    ).toEqual([2322]);
    expect(
      compiler.ask(b, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'b.ts')).map((d) => d.code),
      ),
    ).toEqual([2322]);

    compiler.stop();
  });

  test('a process killed a moment ago is replaced and the next call answers', async ({
    seedInlineFixture,
  }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': CONFIG,
      'a.ts': 'export const x: number = 1;\n',
    });
    const spawned: ProcessChild[] = [];
    const compiler = new CompilerProcess({
      cwd: dir,
      createApi: () => {
        const api = new API({ cwd: dir });
        spawned.push(childOf(api));
        return api;
      },
    });
    const a = candidateFor(dir, 'a.ts');

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'a.ts')).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(spawned).toHaveLength(1);

    spawned[0].kill('SIGKILL');

    expect(
      compiler.ask(a, (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'a.ts')).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(spawned).toHaveLength(2);

    compiler.stop();
  });

  for (const gone of [{ exitCode: 1 }, { signalCode: 'SIGKILL' }]) {
    test(`never calls an API whose child has gone with ${JSON.stringify(gone)}, by a check or by stop`, () => {
      const { compiler, made } = fakeCompiler();
      expect(askFake(compiler)).toEqual([]);
      expect(made[0].calls).toEqual(['parseConfigFile', 'createProgram', 'getSemanticDiagnostics']);

      Object.assign(made[0].child, gone);
      made[0].calls.length = 0;

      expect(askFake(compiler)).toEqual([]);
      expect(made[0].calls).toEqual([]);
      expect(made).toHaveLength(2);

      Object.assign(made[1].child, gone);
      made[1].calls.length = 0;

      compiler.stop();
      expect(made[1].calls).toEqual([]);
    });
  }

  test('a rebuild after markStale reuses the process and releases the old program', () => {
    const { compiler, made } = fakeCompiler();
    expect(askFake(compiler)).toEqual([]);
    made[0].calls.length = 0;

    compiler.markStale();

    expect(askFake(compiler)).toEqual([]);
    expect(made).toHaveLength(1);
    expect(made[0].calls).toEqual([
      'parseConfigFile',
      'createProgram',
      'dispose',
      'getSemanticDiagnostics',
    ]);
  });

  test('a program refused for a removed option is released and not built again', () => {
    const { compiler, made } = fakeCompiler([5102]);

    expect(askFake(compiler)).toBeUndefined();
    expect(askFake(compiler)).toBeUndefined();

    expect(made).toHaveLength(1);
    expect(made[0].calls).toEqual(['parseConfigFile', 'createProgram', 'dispose']);
  });

  test('stop lets a config that failed be tried again', () => {
    let starts = 0;
    const compiler = new CompilerProcess({
      createApi: () => {
        starts += 1;
        throw new Error('cannot start');
      },
    });
    expect(askFake(compiler)).toBeUndefined();
    expect(askFake(compiler)).toBeUndefined();
    expect(starts).toBe(2);

    compiler.stop();

    expect(askFake(compiler)).toBeUndefined();
    expect(starts).toBe(4);
  });

  test('a binary that cannot run leaves the file unchecked and throws nothing later', async ({
    dir,
    seedInlineFixture,
  }) => {
    const broken = path.join(dir, 'not-executable');
    fs.writeFileSync(broken, 'x', { mode: 0o644 });
    await seedInlineFixture({ 'tsconfig.json': CONFIG, 'a.ts': 'export const x: number = 1;\n' });
    let closed = 0;
    const uncaught: unknown[] = [];
    const onUncaught = (error: unknown) => uncaught.push(error);
    process.on('uncaughtException', onUncaught);
    try {
      const compiler = new CompilerProcess({
        cwd: dir,
        createApi: () => {
          const api = new API({ cwd: dir, tsserverPath: broken });
          childOf(api).once('close', () => {
            closed += 1;
          });
          return api;
        },
      });

      expect(compiler.ask(candidateFor(dir, 'a.ts'), () => 'answer')).toBeUndefined();

      await vi.waitFor(() => expect(closed).toBe(2));
      expect(uncaught).toEqual([]);
      compiler.stop();
    } finally {
      process.off('uncaughtException', onUncaught);
    }
  });

  test('two written files under a failing config start two processes, not four', async ({
    dir,
    seedInlineFixture,
  }) => {
    const broken = path.join(dir, 'not-executable');
    fs.writeFileSync(broken, 'x', { mode: 0o644 });
    await seedInlineFixture({
      'tsconfig.json': CONFIG,
      'a.ts': 'export const x: number = 1;\n',
      'b.ts': 'export const y: number = 1;\n',
    });
    let starts = 0;
    const compiler = new CompilerProcess({
      cwd: dir,
      createApi: () => {
        starts += 1;
        return new API({ cwd: dir, tsserverPath: broken });
      },
    });

    expect(compiler.ask(candidateFor(dir, 'a.ts'), () => 'answer')).toBeUndefined();
    expect(compiler.ask(candidateFor(dir, 'b.ts'), () => 'answer')).toBeUndefined();
    expect(starts).toBe(2);

    compiler.markStale();
    expect(compiler.ask(candidateFor(dir, 'a.ts'), () => 'answer')).toBeUndefined();
    expect(starts).toBe(4);

    compiler.stop();
  });

  test('stop ends the process', async ({ seedInlineFixture }) => {
    const dir = await seedInlineFixture({
      'tsconfig.json': CONFIG,
      'a.ts': 'export const x: number = 1;\n',
    });
    const spawned: ProcessChild[] = [];
    const compiler = new CompilerProcess({
      cwd: dir,
      createApi: () => {
        const api = new API({ cwd: dir });
        spawned.push(childOf(api));
        return api;
      },
    });

    expect(
      compiler.ask(candidateFor(dir, 'a.ts'), (program) =>
        program.getSemanticDiagnostics(path.join(dir, 'a.ts')).map((d) => d.code),
      ),
    ).toEqual([]);
    expect(spawned).toHaveLength(1);
    expect(spawned[0].exitCode).toBeNull();
    expect(spawned[0].signalCode).toBeNull();

    compiler.stop();

    await vi.waitFor(() => expect(spawned[0].signalCode ?? spawned[0].exitCode).not.toBeNull());
  });
});
