import * as fs from "node:fs";
import * as path from "node:path";

const cache = new Map<string, string | null>();

export function findTsConfig(startDir: string): string | null {
  const normalised = path.resolve(startDir);

  if (cache.has(normalised)) {
    // biome-ignore lint/style/noNonNullAssertion: guarded by .has() above
    return cache.get(normalised)!;
  }

  let dir = normalised;
  while (true) {
    const candidate = path.join(dir, "tsconfig.json");
    if (fs.existsSync(candidate)) {
      cache.set(normalised, candidate);
      return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      cache.set(normalised, null);
      return null;
    }
    dir = parent;
  }
}

const NO_TSCONFIG_CACHE_KEY = "__no_tsconfig__";

export function tsConfigCacheKey(tsConfigPath: string | null): string {
  return tsConfigPath ?? NO_TSCONFIG_CACHE_KEY;
}

export function findTsConfigForFile(filePath: string): string | null {
  return findTsConfig(path.dirname(path.resolve(filePath)));
}

export function resetDiscoveryCaches(): void {
  cache.clear();
}
