# ts-morph API decisions

## `sourceFile.move()` — not used for import rewriting

**Decision:** Use the TS language service (`ls.getEditsForFileRename`) for import specifier rewriting. Use ts-morph's project graph only for tracking file locations.

**Verified with ts-morph 27.0.2.**

### What `sourceFile.move()` does

1. **Resolution** — finds dependents via `_referenceContainer` (AST-based)
2. **Specifier generation** — writes new import strings via `getRelativePathAsModuleSpecifierTo()`
3. **Graph update** — moves the source file in the in-memory project
4. **Physical move** — renames on disk (with `moveImmediatelySync`) or queues for `project.save()`

Steps 3–4 work correctly. Steps 1–2 have two bugs that make the API unsuitable for import rewriting.

### Bug 1: `.js` extensions stripped

`sourceFile.move()` strips `.js`-family extensions from import specifiers.

```
before:  import { hello } from "./foo.js"
after:   import { hello } from "./subdir/foo"    ← .js stripped
```

This breaks ESM/nodenext projects where `.js` extensions are mandatory.

### Bug 2: extensionless imports not rewritten

`sourceFile.move()` does not resolve extensionless specifiers to `.ts` files.

```
before:  import { hello } from "./foo"
after:   import { hello } from "./foo"            ← not rewritten, still points to old path
```

The TS language service resolves these correctly using the project's `moduleResolution` setting.

### Alternatives considered and rejected

#### Custom `resolutionHost`

ts-morph accepts a `resolutionHost` option on `new Project()` that controls module resolution. This could fix bug #2 (extensionless imports not found) by providing a resolver that matches TypeScript's full `moduleResolution` algorithm.

**Why it doesn't work:** `resolutionHost` controls resolution (step 1 — which file does a specifier point to?) but not specifier generation (step 2 — what string to write). Even with a perfect custom resolver, `getRelativePathAsModuleSpecifierTo()` still strips `.js` extensions. Bug #1 remains. Both steps would need to be pluggable, and step 2 is not.

#### Write back extensions after move

Snapshot specifiers before the move (or infer from tsconfig), let `sourceFile.move()` rewrite them, then post-process dirty files to restore stripped extensions. The extension mapping is deterministic (`.ts`→`.js`, `.cts`→`.cjs`, `.mts`→`.mjs`).

**Why it doesn't work:** Bug #2 means some specifiers are never rewritten at all — they still point to the old path. You can't post-process a specifier that wasn't touched. You'd still need the TS language service (or equivalent) to catch missed rewrites, which puts you back where you started.

#### ESLint `--fix` post-processing

Bundle ESLint with an import-extensions rule; run `--fix` after every move.

**Why it doesn't work:**
- Huge dependency to ship with a refactoring tool
- Requires the user's project to have the right ESLint config (or bundling a fixed config that may conflict)
- `eslint --fix` touches all files matching the rules, not just move-affected imports — `filesModified` would include unrelated lint fixes
- Adds seconds of ESLint startup to every move operation
- Breaks the tool's correctness contract: "move succeeded but code is broken until a third-party tool runs"

### Correct approach

Use `ls.getEditsForFileRename(oldPath, newPath)` from the TS language service for all import rewriting. This delegates to TypeScript's own module resolution, which correctly handles:
- `.js`/`.cjs`/`.mjs` extension preservation
- Extensionless specifiers under all `moduleResolution` modes
- Path aliases (`paths`, `baseUrl`)
- Barrel re-exports
- `rootDirs` mappings

For project graph management, use ts-morph's incremental APIs (`project.removeSourceFile()`, `project.addSourceFileAtPath()`) to keep the graph in sync without rebuilding it.

### Impact on `moveDirectory`

`dir.move()` uses the same `sourceFile.move()` pipeline internally — same two bugs apply. The `moveDirectory` implementation (which currently uses `dir.move()`) has a latent `.js` extension-stripping bug. The fix should follow the same pattern: TS language service for rewriting, ts-morph for graph/physical move. Tracked separately.

---

## Full API audit (2026-03-18)

Audited all operations against the ts-morph docs and the TypeScript language service API. Goal: find cases where we hand-roll something the library already provides correctly.

### `deleteFile` — `sourceFile.delete()` does NOT clean up importers

ts-morph's `SourceFile.delete()` removes the file from the in-memory project graph and queues a physical delete. It does **not** iterate other source files to remove their import/export declarations pointing at the deleted file. Our implementation (in-project import removal, out-of-project walkFiles scan, physical unlink, cache invalidation) is the correct approach — there is no simpler library API.

### `extractFunction` — already uses the right API

`extractFunction` delegates to the TypeScript language service's built-in "Extract Symbol" refactor via `ls.getApplicableRefactors()` + `ls.getEditsForRefactor()`. ts-morph does not add higher-level abstractions over this — `project.getLanguageService().compilerObject` is the intended access path. No hand-rolled reimplementation here.

### `moveSymbol` — TypeScript's "Move to file" refactor

Changed 2026-12-22. ts-morph has no API for "move symbol X from file A to file B"; its `sourceFile.move()` moves a whole file and is broken for our use cases (see above). `move-symbol` asks the language service for the "Move to file" refactor instead, through `project.getLanguageService().compilerObject`. ts-morph's own `getEditsForRefactor` wrapper has no parameter for the target file. What weaver adds around that refactor, and the TypeScript faults it works around, is in [move-symbol's internals](../internals/move-symbol.md).

### Summary

| Area | Library API exists? | Our approach correct? |
|------|--------------------|-----------------------|
| `moveFile` | `getEditsForFileRename` ✓ | Yes — already using it |
| `moveDirectory` | `dir.move()` — buggy | Yes — per-file `getEditsForFileRename` |
| `deleteFile` | `sourceFile.delete()` — incomplete | Yes — manual importer cleanup |
| `extractFunction` | TS LS `getEditsForRefactor` ✓ | Yes — already using it |
| `moveSymbol` | TS LS `getEditsForRefactor` ✓ | Yes — already using it |

### What ts-morph actually provides

ts-morph's value in this codebase is:
1. **LanguageServiceHost management** — `Project` eliminates ~100 lines of `LanguageServiceHost` boilerplate per project type
2. **AST mutation ergonomics** — `sf.getImportDeclarations()`, `decl.remove()`, `addImportDeclaration()` etc. vs raw `ts.factory.update*()` + `ts.createPrinter()`
3. **Project graph lifecycle** — `removeSourceFile()`, `addSourceFileAtPath()`, `refreshFromFileSystemSync()`

Its heavy-lifting APIs (`sourceFile.move()`, `dir.move()`) are bypassed due to bugs. We use ts-morph as infrastructure, not as a feature provider.

---

## ts-morph containment boundary (2026-03-20)

All `import ... from "ts-morph"` statements are confined to `src/ts-engine/`. No files in `src/domain/` or `src/operations/` import ts-morph directly.

### How containment works

| Concern | Approach |
|---------|----------|
| Raw TS language service access | `getLanguageServiceForFile(path)` returns `ts.LanguageService` typed by ts-morph's bundled TypeScript, because the object is ts-morph's |
| Source file refresh | `refreshFile(path)` re-reads that file into the ts-morph project and marks the type check's programs stale; the ts-morph side is a no-op for a file the project does not already track, which `ensureProject` adds on the next lookup anyway |
| Diagnostics for a file | `getTypeErrorsForFile(path)` returns the semantic diagnostics of the config's program in the TypeScript 7.1 process, or `null` when no config can judge the file — diagnostics are answered by that process, not ts-morph; see [ts-morph.md](ts-morph.md) |
| Function metadata | `getFunction(file, name)` returns `{ name, parameters: { name }[] }` — no ts-morph types leak |
| One-off AST parsing | `createThrowawaySourceFile(path, content)` in `src/ts-engine/imports/throwaway-project.ts` — domain files call this instead of `new Project()` directly. Returns a ts-morph `SourceFile`, so domain files still use ts-morph's AST API through it, but they don't import `Project`. |
| Importer cleanup | `tsRemoveImportersOf()` in `src/ts-engine/imports/remove-importers.ts` — standalone function following the `tsMoveSymbol` pattern |
| Symbol resolution | `symbol-ref.ts` in `src/ts-engine/move-symbol/` — only consumed by `move-symbol.ts` |

### What this means for a ts-morph version bump

A ts-morph major version bump now touches files in `src/ts-engine/` only. Domain and operation files depend on project-owned interfaces (`Engine`, `WorkspaceScope`) and the TypeScript package's `ts.LanguageService` type — neither changes when ts-morph updates.

## `SourceFile#save()` carries a byte-order mark that `getFullText()` drops

Verified against ts-morph 28.0.0. When ts-morph reads a file that begins with a UTF-8 BOM it
strips the mark from the in-memory text and remembers it privately. `getFullText()` therefore
never includes the BOM, while `save()` re-adds it on the way out. The two are not interchangeable:

| | starts with BOM |
|---|---|
| on disk, before | yes |
| `getFullText()` | **no** |
| after `save()` | yes |
| after `writeFile(getFullText())` | **no** |

So replacing `await sf.save()` with a write through the `FileSystem` port silently strips the BOM
unless the caller puts it back. There is no public accessor to ask a `SourceFile` whether it had
one — the flag is a private own-property, and `compilerNode.hasBOM` is undefined — so the only
supported way to detect it is to read the file's existing bytes before overwriting them. That is
what `persistSourceFile` (`src/ts-engine/project/persist-source-file.ts`) does, and why it reads a file it
is about to replace.

## `compilerOptions.set()` marks every file unsaved and may not take effect

Verified against ts-morph 28.0.0 and TypeScript 6.0.2. After `project.compilerOptions.set()`, `isSaved()` is false for every source file, so it can't say which files an operation changed. A program that already exists is also reused as it was: setting `allowJs` adds no `.js` file until the project's list of files changes.
