# Internals: move-symbol

User-facing reference: [docs/commands/move-symbol.md](../commands/move-symbol.md).

## How it works

TypeScript's "Move to file" refactor computes the move. weaver decides whether the move is allowed, asks for the edits, and corrects the parts the refactor gets wrong or leaves out.

```
tool call
  │
  ▼ dispatcher (src/daemon/dispatcher.ts)
  │   validates sourceFile and destFile against workspace boundary
  ▼ tsMoveSymbol() (src/ts-engine/move-symbol/move-symbol.ts)
  │   ├─ refuse
  │   │     SYMBOL_NOT_FOUND, NOT_SUPPORTED for `export { }`, SYMBOL_EXISTS without force
  │   ├─ prepare the destination
  │   │     force: drop its declaration of the name
  │   │     drop its import of the symbol, renaming an alias back to the symbol's name
  │   ├─ repointReExports()
  │   │     `export { X } from` the source → from the destination
  │   ├─ moveToFile()
  │   │     getEditsForRefactor("Move to file", { targetFile })
  │   │     apply the edits to each file inside the workspace; others go to filesSkipped
  │   │     put the declaration's own text in the destination, after a blank line
  │   ├─ drop the destination's imports from itself, merge each importer's imports of it
  │   ├─ write the changed files
  │   └─ invalidateProject(sourceFile), also when the move fails
  ▼ dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  ▼ result { status, filesModified, filesSkipped, typeErrors }
```

## Technical decisions

**Build on TypeScript's refactor (2026-12-22).** The alternative was to go on writing import text by hand and add each missing case: endings, `import type`, aliases, orphaned imports, quotes. The refactor covers those, and also repoints namespace importers and exports a source-local helper that the moved declaration uses. The cost is the fix-ups below.

**This path ties the engine to TypeScript 6.** TypeScript 7.1.2 has no "Move to file" refactor, so moving weaver's engine to TypeScript 7 means replacing it.

**Path endings.** An importer gets the ending its own imports use, which TypeScript works out. For an import added to the source or the destination weaver chooses `importModuleSpecifierEnding`: `"js"` when `module` is one of the Node modes or `allowImportingTsExtensions` is on, and `"auto"` otherwise. TypeScript turns `"js"` into `.ts` when `allowImportingTsExtensions` is on. With `"auto"`, a file with no imports in such a project would get `./names`, which Node can't load. Known limit: a source or destination that writes `.js` in an `allowImportingTsExtensions` project gets `.ts` in the import added to it.

**Quotes.** The refactor takes one quote style for all files, so weaver asks once for each style and picks per file. A file's style is that of its first string literal, or of the source's when it has none.

**The declaration's text comes from the source.** The refactor reprints the declaration with its own indentation and punctuation. weaver discards that insertion and appends the text the refactor removes from the source, with the comments attached to it. A comment that a blank line separates from the declaration, such as a licence or a section heading, stays in the source.

**JavaScript importers.** A project without `allowJs` leaves `.js` files out of the program, although they may import the source, so the move turns `allowJs` on for the project it is about to discard.

## Gotchas

- **TypeScript 6.0.2 carries `import * as path from "node:path"` across as `import type * as path`,** even when the declaration calls through it. The same happens to a default import of an `export =` module. `moveToFile` puts such an import back to a value import when the source's was one.
- **TypeScript 6.0.2 throws "Changes overlap"** when it moves the statement below a file header and adds the source's first import. `moveToFile` takes the header off before asking and puts it back after.
- **The refactor leaves re-exports alone,** and one that still names the old file is broken. `export * from` the source is not handled: the barrel stops exporting the symbol, and since the move doesn't modify the barrel's importers, the response reports no type error.
- **A moved declaration that used the destination through an alias or a namespace** (`import { y as why } from "./b"`, moved into `b`) keeps the name it used, which the destination doesn't define. The response reports the type error.
- **An added import has a semicolon in a new file,** even when the source uses none: TypeScript decides by the file it writes to.
