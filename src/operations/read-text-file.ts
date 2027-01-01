import { isUtf8 } from 'node:buffer';
import type { WorkspaceScope } from '../domain/workspace-scope.js';

const SNIFF_BYTES = 512;

export function readTextFile(scope: WorkspaceScope, filePath: string): string | null {
  try {
    const bytes = scope.fs.readBytes(filePath);
    if (bytes.subarray(0, SNIFF_BYTES).includes(0)) return null;
    if (!isUtf8(bytes)) {
      scope.recordSkipped(filePath);
      return null;
    }
    return bytes.toString('utf8');
  } catch {
    scope.recordSkipped(filePath);
    return null;
  }
}
