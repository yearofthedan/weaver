import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll } from 'vite-plus/test';

const TEST_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'wv-'));

process.env.HOME = TEST_HOME;

afterAll(() => {
  fs.rmSync(TEST_HOME, { recursive: true, force: true });
});
