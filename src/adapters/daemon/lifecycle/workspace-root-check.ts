import * as fs from "node:fs";

type StatRoot = (root: string) => { ino: number } | undefined;

const statRoot: StatRoot = (root) => fs.statSync(root, { throwIfNoEntry: false });

export function createWorkspaceRootCheck(root: string, stat: StatRoot = statRoot): () => boolean {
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
