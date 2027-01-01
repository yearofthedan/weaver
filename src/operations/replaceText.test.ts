import { execSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect } from 'vite-plus/test';
import { FIXTURES, readFile, fixtureTest as test } from '../__testHelpers__/helpers.js';
import { WorkspaceScope } from '../domain/workspace-scope.js';
import { makeThrowingScope } from '../ports/__testHelpers__/throwing-filesystem.js';
import { NodeFileSystem } from '../ports/node-filesystem.js';
import { replaceText } from './replaceText.js';

function makeScope(dir: string): WorkspaceScope {
  return new WorkspaceScope(dir, new NodeFileSystem());
}

function linkToEnv(dir: string): string {
  fs.writeFileSync(path.join(dir, '.env'), 'API_KEY=secret\n');
  const link = path.join(dir, 'notes.txt');
  fs.symlinkSync('.env', link);
  return link;
}

describe('replaceText operation', () => {
  describe('pattern mode', () => {
    test('leaves a sensitive file alone when a symlink in the workspace points at it', async ({
      dir,
    }) => {
      linkToEnv(dir);
      fs.writeFileSync(path.join(dir, 'plain.txt'), 'API_KEY=documented\n');
      const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' };
      execSync('git init && git add .', { cwd: dir, env, stdio: 'pipe' });

      const result = await replaceText(makeScope(dir), { pattern: 'API_KEY', replacement: 'X' });

      expect(result).toEqual({
        filesModified: [path.join(dir, 'plain.txt')],
        filesSkipped: [],
        replacementCount: 1,
      });
      expect(readFile(dir, '.env')).toBe('API_KEY=secret\n');
    });

    test('records unreadable files as skipped', async ({ seedInlineFixture }) => {
      const dir = await seedInlineFixture({
        'src/ok.ts': "export const foo = 'bar';\n",
        'src/secret.ts': "export const foo = 'secret';\n",
      });
      const unreadable = path.join(dir, 'src/secret.ts');
      const scope = makeThrowingScope(dir, unreadable);
      const result = await replaceText(scope, { pattern: 'foo', replacement: 'baz' });

      expect(result.filesSkipped).toEqual([unreadable]);
    });

    test('leaves a file it cannot decode byte-identical, lists it, and edits its neighbours', async ({
      dir,
    }) => {
      const latin1 = path.join(dir, 'latin1.txt');
      const latin1Bytes = Buffer.concat([
        Buffer.from('caf'),
        Buffer.from([0xe9]),
        Buffer.from(' MARK\n'),
      ]);
      fs.writeFileSync(latin1, latin1Bytes);
      fs.writeFileSync(path.join(dir, 'ok.txt'), 'MARK\n');

      const result = await replaceText(makeScope(dir), { pattern: 'MARK', replacement: 'MXRK' });

      expect(result).toEqual({
        filesModified: [path.join(dir, 'ok.txt')],
        filesSkipped: [latin1],
        replacementCount: 1,
      });
      expect(fs.readFileSync(latin1)).toEqual(latin1Bytes);
    });

    test('skips a binary file that is not valid UTF-8 without listing it', async ({ dir }) => {
      const binary = path.join(dir, 'blob.bin');
      const bytes = Buffer.concat([
        Buffer.from('MARK'),
        Buffer.from([0x00, 0xff, 0xfe, 0x80]),
        Buffer.from('rest'),
      ]);
      fs.writeFileSync(binary, bytes);

      const result = await replaceText(makeScope(dir), { pattern: 'MARK', replacement: 'MXRK' });

      expect(result).toEqual({ filesModified: [], filesSkipped: [], replacementCount: 0 });
      expect(fs.readFileSync(binary)).toEqual(bytes);
    });

    test('skips a binary file that is valid UTF-8 without listing it', async ({ dir }) => {
      const nulled = path.join(dir, 'nulled.txt');
      const bytes = Buffer.from('MARK\x00rest\n', 'utf8');
      fs.writeFileSync(nulled, bytes);

      const result = await replaceText(makeScope(dir), { pattern: 'MARK', replacement: 'MXRK' });

      expect(result).toEqual({ filesModified: [], filesSkipped: [], replacementCount: 0 });
      expect(fs.readFileSync(nulled)).toEqual(bytes);
    });

    test('keeps a BOM and still edits a literal U+FFFD', async ({ dir }) => {
      const bom = path.join(dir, 'bom.txt');
      const bomPrefix = Buffer.from([0xef, 0xbb, 0xbf]);
      fs.writeFileSync(bom, Buffer.concat([bomPrefix, Buffer.from('MARK\n')]));
      const replacementChar = path.join(dir, 'replacement-char.txt');
      fs.writeFileSync(replacementChar, 'MARK \ufffd\n');

      const result = await replaceText(makeScope(dir), { pattern: 'MARK', replacement: 'MXRK' });

      expect(result.filesModified.sort()).toEqual([bom, replacementChar]);
      expect(result.replacementCount).toBe(2);
      expect(fs.readFileSync(bom)).toEqual(Buffer.concat([bomPrefix, Buffer.from('MXRK\n')]));
      expect(fs.readFileSync(replacementChar, 'utf8')).toBe('MXRK \ufffd\n');
    });

    test('does not write a file whose replacement would leave a half character', async ({
      dir,
    }) => {
      const emoji = path.join(dir, 'emoji.txt');
      const bytes = Buffer.from('x😀 tail\n', 'utf8');
      fs.writeFileSync(emoji, bytes);

      const result = await replaceText(makeScope(dir), { pattern: 'x.', replacement: 'Y' });

      expect(result).toEqual({ filesModified: [], filesSkipped: [emoji], replacementCount: 0 });
      expect(fs.readFileSync(emoji)).toEqual(bytes);
    });

    test('throws VALIDATION_ERROR when only pattern is provided without replacement', async ({
      dir,
    }) => {
      await expect(replaceText(makeScope(dir), { pattern: 'foo' })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });

    test('throws VALIDATION_ERROR when only replacement is provided without pattern', async ({
      dir,
    }) => {
      await expect(replaceText(makeScope(dir), { replacement: 'bar' })).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });
  });

  describe('surgical mode', () => {
    test('refuses an edit through a symlink to a sensitive file', async ({ dir }) => {
      const link = linkToEnv(dir);

      await expect(
        replaceText(makeScope(dir), {
          edits: [{ file: link, line: 1, col: 1, oldText: 'API_KEY', newText: 'X' }],
        }),
      ).rejects.toMatchObject({ code: 'SENSITIVE_FILE' });

      expect(readFile(dir, '.env')).toBe('API_KEY=secret\n');
    });

    test('rejects an outside path before reading it, even when oldText would not match', async ({
      dir,
    }) => {
      await expect(
        replaceText(makeScope(dir), {
          edits: [{ file: '/etc/passwd', line: 1, col: 1, oldText: 'no-such-text', newText: 'x' }],
        }),
      ).rejects.toMatchObject({ code: 'WORKSPACE_VIOLATION' });
    });

    test('throws TEXT_MISMATCH with an out-of-range message when the line is zero or negative', async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      await expect(
        replaceText(makeScope(dir), {
          edits: [
            {
              file: path.join(dir, 'src/utils.ts'),
              line: 0,
              col: 1,
              oldText: 'greetUser',
              newText: 'whatever',
            },
          ],
        }),
      ).rejects.toMatchObject({
        code: 'TEXT_MISMATCH',
        message: expect.stringContaining('out of range'),
      });
    });

    test('requires either pattern+replacement or edits', async ({ dir }) => {
      await expect(replaceText(makeScope(dir), {})).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
      });
    });

    test('resolves relative edit paths against the scope root, absolute ones as given', async ({
      seedNamedFixture,
    }) => {
      const dir = await seedNamedFixture(FIXTURES.simpleTs.name);
      const absolute = path.join(dir, 'src/utils.ts');

      const result = await replaceText(makeScope(dir), {
        edits: [
          { file: 'src/utils.ts', line: 1, col: 17, oldText: 'greetUser', newText: 'hi' },
          { file: absolute, line: 2, col: 11, oldText: 'Hello', newText: 'Hey' },
        ],
      });

      expect(result.filesModified).toEqual([absolute]);
      expect(result.replacementCount).toBe(2);
      expect(readFile(dir, 'src/utils.ts')).toBe(
        `export function hi(name: string): string {\n  return \`Hey, \${name}\`;\n}\n`,
      );
    });

    test('refuses a file it cannot decode, writing neither it nor the file edited before it', async ({
      dir,
    }) => {
      const ok = path.join(dir, 'ok.ts');
      fs.writeFileSync(ok, 'const MARK = 1;\n');
      const okBytes = fs.readFileSync(ok);
      const latin1 = path.join(dir, 'latin1.txt');
      const latin1Bytes = Buffer.concat([
        Buffer.from('caf'),
        Buffer.from([0xe9]),
        Buffer.from(' MARK\n'),
      ]);
      fs.writeFileSync(latin1, latin1Bytes);

      await expect(
        replaceText(makeScope(dir), {
          edits: [
            { file: ok, line: 1, col: 7, oldText: 'MARK', newText: 'MXRK' },
            { file: latin1, line: 1, col: 5, oldText: 'MARK', newText: 'MXRK' },
          ],
        }),
      ).rejects.toMatchObject({
        code: 'NOT_SUPPORTED',
        message: expect.stringContaining('latin1.txt'),
      });

      expect(fs.readFileSync(ok)).toEqual(okBytes);
      expect(fs.readFileSync(latin1)).toEqual(latin1Bytes);
    });

    test('edits a valid UTF-8 file with a null byte near its start', async ({ dir }) => {
      const file = path.join(dir, 'nulled.txt');
      fs.writeFileSync(file, 'MARK\x00tail\n');

      const result = await replaceText(makeScope(dir), {
        edits: [{ file, line: 1, col: 1, oldText: 'MARK', newText: 'MXRK' }],
      });

      expect(result.filesModified).toEqual([file]);
      expect(result.replacementCount).toBe(1);
      expect(fs.readFileSync(file, 'utf8')).toBe('MXRK\x00tail\n');
    });

    test('refuses an edit whose result would leave a half character', async ({ dir }) => {
      const emoji = path.join(dir, 'emoji.txt');
      const bytes = Buffer.from('😀\n', 'utf8');
      fs.writeFileSync(emoji, bytes);

      await expect(
        replaceText(makeScope(dir), {
          edits: [{ file: emoji, line: 1, col: 1, oldText: '\ud83d', newText: 'Y' }],
        }),
      ).rejects.toMatchObject({ code: 'NOT_SUPPORTED' });

      expect(fs.readFileSync(emoji)).toEqual(bytes);
    });
  });
});
