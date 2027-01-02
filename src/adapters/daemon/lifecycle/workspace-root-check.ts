import * as fs from 'node:fs';

type StatRoot = (root: string) => { ino: number } | undefined;

const statRoot: StatRoot = (root) => fs.statSync(root, { throwIfNoEntry: false });

export function createWorkspaceRootCheck(root: string, stat: StatRoot = statRoot): () => boolean {
  // simplified: a root deleted and re-created with the same inode between two checks goes unnoticed; upgrade when a user reports stale answers after a re-clone.
  const startupInode = stat(root)?.ino;
  return () => {
    try {
      const current = stat(root);
      return current === undefined || current.ino !== startupInode;
    } catch {
      return false;
    }
  };
}
