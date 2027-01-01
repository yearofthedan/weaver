import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { fixtureTest } from '../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { makeThrowingScope } from '../ports/__testHelpers__/throwing-filesystem.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { searchText } from './searchText.js';

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

function gitAddAll(dir: string): void {
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
  execSync('git init && git add .', { cwd: dir, env, stdio: 'pipe' });
}

describe('searchText operation', () => {
  fixtureTest('skips binary files (files containing a null byte)', async ({ dir }) => {
    fs.writeFileSync(path.join(dir, 'text.ts'), 'greetUser\n');
    fs.writeFileSync(
      path.join(dir, 'binary.bin'),
      Buffer.concat([Buffer.from('greetUser'), Buffer.from([0x00]), Buffer.from('more content')]),
    );

    const result = await searchText('greetUser', makeScope(dir));

    expect(result.matches.map((m) => m.file)).toEqual([path.join(dir, 'text.ts')]);
    expect(result.filesSkipped).toEqual([]);
  });

  fixtureTest('leaves out a file that is not valid UTF-8 and lists it', async ({ dir }) => {
    fs.writeFileSync(path.join(dir, 'plain.txt'), 'greetUser\n');
    const latin1 = path.join(dir, 'latin1.txt');
    fs.writeFileSync(
      latin1,
      Buffer.concat([Buffer.from('caf'), Buffer.from([0xe9]), Buffer.from(' greetUser\n')]),
    );

    const result = await searchText('greetUser', makeScope(dir));

    expect(result.matches.map((m) => m.file)).toEqual([path.join(dir, 'plain.txt')]);
    expect(result.filesSkipped).toEqual([latin1]);
  });

  fixtureTest('counts the binary sniff window in bytes, not characters', async ({ dir }) => {
    const accented = path.join(dir, 'accented.txt');
    fs.writeFileSync(
      accented,
      Buffer.concat([Buffer.from('é'.repeat(300)), Buffer.from([0x00]), Buffer.from('needle\n')]),
    );

    const result = await searchText('needle', makeScope(dir));

    expect(result.matches.map((m) => m.file)).toEqual([accented]);
  });

  fixtureTest(
    'searches a file whose null byte sits past the binary sniff window',
    async ({ dir }) => {
      fs.writeFileSync(path.join(dir, 'late-null.ts'), `${'a'.repeat(600)}\0needle\n`);

      const result = await searchText('needle', makeScope(dir));

      expect(result.matches.map((m) => m.file)).toEqual([path.join(dir, 'late-null.ts')]);
    },
  );

  fixtureTest('records unreadable files as skipped', async ({ dir }) => {
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src/ok.ts'), "export const greeting = 'hello';\n");
    const unreadable = path.join(dir, 'src/secret.ts');
    fs.writeFileSync(unreadable, "export const greeting = 'secret';\n");

    const scope = makeThrowingScope(dir, unreadable);
    const result = await searchText('greeting', scope);

    expect(result.matches.some((m) => m.file.endsWith('ok.ts'))).toBe(true);
    expect(result.matches.every((m) => !m.file.endsWith('secret.ts'))).toBe(true);
    expect(scope.skipped).toContain(unreadable);
  });

  fixtureTest(
    'skips a symlink that resolves outside the workspace and reports it',
    async ({ dir }) => {
      fs.writeFileSync(path.join(dir, 'secret.ts'), 'const SECRET_SENTINEL = 1;\n');
      fs.mkdirSync(path.join(dir, 'src'));
      fs.symlinkSync(path.join('..', 'secret.ts'), path.join(dir, 'src', 'link.ts'));
      gitAddAll(dir);

      const workspace = path.join(dir, 'src');
      const result = await searchText('SECRET_SENTINEL', makeScope(workspace));

      expect(result.matches).toEqual([]);
      expect(result.filesSkipped).toEqual([path.join(workspace, 'link.ts')]);
    },
  );

  fixtureTest('skips a symlink to a sensitive file inside the workspace', async ({ dir }) => {
    fs.writeFileSync(path.join(dir, '.env'), 'API_KEY=secret\n');
    fs.writeFileSync(path.join(dir, 'plain.txt'), 'API_KEY=documented\n');
    fs.symlinkSync('.env', path.join(dir, 'notes.txt'));
    gitAddAll(dir);

    const result = await searchText('API_KEY', makeScope(dir));

    expect(result.matches.map((m) => m.file)).toEqual([path.join(dir, 'plain.txt')]);
  });

  fixtureTest(
    'trailing newline stripping: identical results for files with and without trailing newline',
    async ({ dir }) => {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/with.ts'), 'aaa\nbbb\nccc\n');
      fs.writeFileSync(path.join(dir, 'src/without.ts'), 'aaa\nbbb\nccc');

      const withNl = await searchText('bbb', makeScope(dir), { glob: '**/with.ts', context: 10 });
      const withoutNl = await searchText('bbb', makeScope(dir), {
        glob: '**/without.ts',
        context: 10,
      });

      expect(withNl.matches[0].surroundingText).toBe('aaa\nbbb\nccc');
      expect(withoutNl.matches[0].surroundingText).toBe('aaa\nbbb\nccc');
    },
  );
});
