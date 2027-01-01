import { afterEach } from 'vite-plus/test';
import { engineProvider } from '../adapters/daemon/freshness/engine-provider.js';
import { TsMorphEngine } from '../ts-engine/engine.js';

for (const key of [
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_COMMON_DIR',
  'GIT_PREFIX',
  'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_NAMESPACE',
  'GIT_CEILING_DIRECTORIES',
]) {
  delete process.env[key];
}

engineProvider.useFactory(async (workspaceRoot) => new TsMorphEngine(workspaceRoot));

afterEach(() => {
  engineProvider.invalidateAll();
});
