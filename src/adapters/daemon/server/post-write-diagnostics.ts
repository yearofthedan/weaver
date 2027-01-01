import * as path from 'node:path';
import type { WorkspaceScope } from '../../../domain/workspace-scope.js';
import type { Engine } from '../../../operations/engine.js';
import type { PostWriteDiagnostics, TypeDiagnostic } from '../../../operations/types.js';
import { MAX_DIAGNOSTICS } from '../../../operations/types.js';
import { TYPECHECK_EXTENSIONS } from '../../../utils/extensions.js';

export async function getTypeErrorsForFiles(
  engine: Engine,
  files: string[],
  scope: WorkspaceScope,
): Promise<PostWriteDiagnostics> {
  const written = files.filter((f) => scope.fs.exists(f));

  for (const file of written) {
    engine.refreshFile(file);
  }

  const tsFiles = written.filter((f) => TYPECHECK_EXTENSIONS.has(path.extname(f)));

  let totalCount = 0;
  const allDiagnostics: TypeDiagnostic[] = [];
  const filesNotTypeChecked: string[] = [];

  for (const file of tsFiles) {
    const result = await engine.getTypeErrors(file);
    if (!result) {
      filesNotTypeChecked.push(file);
      continue;
    }
    totalCount += result.errorCount;
    for (const d of result.diagnostics) {
      if (allDiagnostics.length < MAX_DIAGNOSTICS) {
        allDiagnostics.push(d);
      }
    }
  }

  return {
    typeErrors: allDiagnostics,
    typeErrorCount: totalCount,
    typeErrorsTruncated: totalCount > MAX_DIAGNOSTICS,
    filesNotTypeChecked,
  };
}
