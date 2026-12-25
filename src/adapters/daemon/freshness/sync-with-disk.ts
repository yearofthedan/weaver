import type { DiskStamps } from "./disk-stamps.js";

export function syncWithDisk(
  stamps: DiskStamps,
  engine: { invalidateFile: (path: string) => void; invalidateAll: () => void },
): void {
  for (const path of stamps.paths()) {
    const wasPresent = stamps.isPresent(path);
    if (!stamps.takeChange(path)) continue;
    if (wasPresent && stamps.isPresent(path)) engine.invalidateFile(path);
    else engine.invalidateAll();
  }
}
