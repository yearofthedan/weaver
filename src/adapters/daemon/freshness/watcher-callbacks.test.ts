import { describe, expect, it, vi } from 'vite-plus/test';
import { InMemoryFileSystem } from '../../../ports/__testHelpers__/in-memory-filesystem.js';
import { createDiskStamps } from './disk-stamps.js';
import { buildWatcherCallbacks } from './watcher-callbacks.js';

describe('buildWatcherCallbacks', () => {
  function harness(shouldSuppress: (filePath: string) => boolean) {
    const invalidateFile = vi.fn();
    const invalidateAll = vi.fn();
    const fs = new InMemoryFileSystem();
    const stamps = createDiskStamps(fs, () => true);
    const callbacks = buildWatcherCallbacks({
      shouldSuppress,
      takeChange: stamps.takeChange,
      recordStamp: stamps.record,
      invalidateFile,
      invalidateAll,
    });
    return { callbacks, invalidateFile, invalidateAll, fs, stamps };
  }

  describe.each([
    ['a .ts file', '/workspace/src/utils.ts'],
    ['a .tsx file', '/workspace/src/App.tsx'],
  ])('for %s', (_label, filePath) => {
    describe('onFileChanged', () => {
      it("skips invalidateFile when the ledger marks the write as the daemon's own", () => {
        const { callbacks, invalidateFile } = harness(() => true);

        callbacks.onFileChanged(filePath);

        expect(invalidateFile).not.toHaveBeenCalled();
      });

      it('invalidates the file when the ledger does not recognise the write', () => {
        const { callbacks, invalidateFile } = harness(() => false);

        callbacks.onFileChanged(filePath);

        expect(invalidateFile).toHaveBeenCalledExactlyOnceWith(filePath);
      });
    });

    describe('onFileAdded', () => {
      it("skips invalidateAll when the ledger marks the add as the daemon's own", () => {
        const { callbacks, invalidateAll } = harness(() => true);

        callbacks.onFileAdded(filePath);

        expect(invalidateAll).not.toHaveBeenCalled();
      });

      it('invalidates all compilers when the ledger does not recognise the add', () => {
        const { callbacks, invalidateAll } = harness(() => false);

        callbacks.onFileAdded(filePath);

        expect(invalidateAll).toHaveBeenCalledOnce();
      });
    });

    describe('onFileRemoved', () => {
      it("skips invalidateAll when the ledger marks the removal as the daemon's own", () => {
        const { callbacks, invalidateAll } = harness(() => true);

        callbacks.onFileRemoved(filePath);

        expect(invalidateAll).not.toHaveBeenCalled();
      });

      it('invalidates all compilers when the ledger does not recognise the removal', () => {
        const { callbacks, invalidateAll } = harness(() => false);

        callbacks.onFileRemoved(filePath);

        expect(invalidateAll).toHaveBeenCalledOnce();
      });
    });
  });

  it('asks the ledger about the exact path from the event, not a derived one', () => {
    const shouldSuppress = vi.fn(() => true);
    const { callbacks } = harness(shouldSuppress);

    callbacks.onFileChanged('/workspace/src/exact-path.ts');

    expect(shouldSuppress).toHaveBeenCalledExactlyOnceWith('/workspace/src/exact-path.ts');
  });

  describe('when a request has already picked up the change', () => {
    it('does not refresh a changed file again, and refreshes it on its next change', () => {
      const { callbacks, invalidateFile, fs, stamps } = harness(() => false);
      fs.writeFile('/workspace/src/utils.ts', 'one');
      stamps.takeChange('/workspace/src/utils.ts');

      callbacks.onFileChanged('/workspace/src/utils.ts');
      expect(invalidateFile).not.toHaveBeenCalled();

      fs.writeFile('/workspace/src/utils.ts', 'two');
      callbacks.onFileChanged('/workspace/src/utils.ts');
      expect(invalidateFile).toHaveBeenCalledExactlyOnceWith('/workspace/src/utils.ts');
    });

    it('does not drop the engine again for a removed file', () => {
      const { callbacks, invalidateAll, fs, stamps } = harness(() => false);
      fs.writeFile('/workspace/src/utils.ts', 'one');
      stamps.record('/workspace/src/utils.ts');
      fs.unlink('/workspace/src/utils.ts');
      stamps.takeChange('/workspace/src/utils.ts');

      callbacks.onFileRemoved('/workspace/src/utils.ts');

      expect(invalidateAll).not.toHaveBeenCalled();
    });
  });

  it("records an added file's stamp, and drops the engine even when the stamp was known", () => {
    const { callbacks, invalidateAll, fs, stamps } = harness(() => false);
    fs.writeFile('/workspace/src/new.ts', 'one');

    callbacks.onFileAdded('/workspace/src/new.ts');
    expect(stamps.takeChange('/workspace/src/new.ts')).toBe(false);

    callbacks.onFileAdded('/workspace/src/new.ts');
    expect(invalidateAll).toHaveBeenCalledTimes(2);
  });

  it("leaves the stamps alone for the daemon's own writes", () => {
    const { callbacks, stamps } = harness(() => true);

    callbacks.onFileChanged('/workspace/src/changed.ts');
    callbacks.onFileAdded('/workspace/src/added.ts');
    callbacks.onFileRemoved('/workspace/src/removed.ts');

    expect(stamps.paths()).toEqual([]);
  });
});
