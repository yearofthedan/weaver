import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterEach, describe, expect, it } from 'vite-plus/test';
import { NodeFileSystem } from './node-filesystem.js';
import { isOccupied } from './occupied.js';

describe('isOccupied', () => {
  const tmpDirs: string[] = [];

  afterEach(() => {
    for (const dir of tmpDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function makeTmpDir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'occupied-'));
    tmpDirs.push(dir);
    return dir;
  }

  it('reports a symlink whose target does not exist as occupied', () => {
    const workspace = makeTmpDir();
    const link = path.join(workspace, 'dangling.ts');
    fs.symlinkSync(path.join(workspace, 'missing.ts'), link);
    const fsPort = new NodeFileSystem();

    expect(fsPort.exists(link)).toBe(false);
    expect(isOccupied(fsPort, link)).toBe(true);
  });

  it('reports a path whose parent cannot be listed as not occupied', () => {
    const workspace = makeTmpDir();
    const missing = path.join(workspace, 'absent', 'x.ts');

    expect(isOccupied(new NodeFileSystem(), missing)).toBe(false);
  });

  it('reports the filesystem root as occupied', () => {
    expect(isOccupied(new NodeFileSystem(), path.sep)).toBe(true);
  });
});
