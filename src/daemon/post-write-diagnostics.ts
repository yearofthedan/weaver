import * as path from "node:path";
import type { WorkspaceScope } from "../domain/workspace-scope.js";
import type { Engine } from "../operations/engine.js";
import type { PostWriteDiagnostics, TypeDiagnostic } from "../operations/types.js";
import { MAX_DIAGNOSTICS } from "../operations/types.js";
import { TYPECHECK_EXTENSIONS } from "../utils/extensions.js";

/**
 * Check type errors only in the given files and return the three post-write
 * diagnostic fields. Queries cover the files weaver type-checks.
 * Results are capped at MAX_DIAGNOSTICS total across all files;
 * typeErrorCount reflects the true total.
 *
 * Takes the project's own `Engine` so the check runs against the same
 * compiler state the write did.
 */
export async function getTypeErrorsForFiles(
  engine: Engine,
  files: string[],
  scope: WorkspaceScope,
): Promise<PostWriteDiagnostics> {
  const written = files.filter((f) => scope.fs.exists(f));

  // Every written path is offered to the engine, which decides what it holds for
  // that path: a `.js` module reaches the program its `.ts` importer is checked
  // against, so stale text there reports the importer against content that has
  // since changed on disk.
  //
  // Refreshes come before any query. An engine is free to implement refreshFile
  // by dropping a whole cached project, so interleaving refresh and query
  // rebuilds that project once per file.
  for (const file of written) {
    engine.refreshFile(file);
  }

  const tsFiles = written.filter((f) => TYPECHECK_EXTENSIONS.has(path.extname(f)));

  let totalCount = 0;
  const allDiagnostics: TypeDiagnostic[] = [];

  for (const file of tsFiles) {
    const result = await engine.getTypeErrors(file, scope);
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
  };
}
