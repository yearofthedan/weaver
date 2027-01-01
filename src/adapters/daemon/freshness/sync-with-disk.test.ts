import { describe, expect, it, vi } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { createDiskStamps } from './disk-stamps.js';
import { syncWithDisk } from './sync-with-disk.js';

function setup() {
  const fs = new InMemoryFileSystem();
  const stamps = createDiskStamps(fs, () => true);
  fs.writeFile('/w/a.ts', 'one');
  fs.writeFile('/w/b.ts', 'one');
  stamps.record('/w/a.ts');
  stamps.record('/w/b.ts');
  const engine = { invalidateFile: vi.fn(), invalidateAll: vi.fn() };
  return { fs, stamps, engine };
}

describe('syncWithDisk', () => {
  it('leaves the engine alone when no recorded file has changed', () => {
    const { stamps, engine } = setup();

    syncWithDisk(stamps, engine);

    expect(engine.invalidateFile).not.toHaveBeenCalled();
    expect(engine.invalidateAll).not.toHaveBeenCalled();
  });

  it('refreshes only the file that changed, and only on the first sync after the change', () => {
    const { fs, stamps, engine } = setup();
    fs.writeFile('/w/b.ts', 'two');

    syncWithDisk(stamps, engine);
    syncWithDisk(stamps, engine);

    expect(engine.invalidateFile).toHaveBeenCalledExactlyOnceWith('/w/b.ts');
    expect(engine.invalidateAll).not.toHaveBeenCalled();
  });

  it('drops the whole engine when a recorded file is gone', () => {
    const { fs, stamps, engine } = setup();
    fs.unlink('/w/a.ts');

    syncWithDisk(stamps, engine);

    expect(engine.invalidateAll).toHaveBeenCalledOnce();
    expect(engine.invalidateFile).not.toHaveBeenCalled();
  });

  it('drops the whole engine when a file recorded as missing is back', () => {
    const { fs, stamps, engine } = setup();
    fs.unlink('/w/a.ts');
    stamps.record('/w/a.ts');
    fs.writeFile('/w/a.ts', 'one');

    syncWithDisk(stamps, engine);

    expect(engine.invalidateAll).toHaveBeenCalledOnce();
    expect(engine.invalidateFile).not.toHaveBeenCalled();
  });
});
