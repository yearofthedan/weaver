# Internals: move-symbol

User-facing reference: [docs/commands/move-symbol.md](../commands/move-symbol.md).

## How it works

TypeScript's "Move to file" refactor computes the move. weaver decides whether the move is allowed, asks for the edits, and corrects the parts the refactor gets wrong or leaves out.

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  │   validates sourceFile and destFile against workspace boundary
  ▼ tsMoveSymbol() (src/ts-engine/move-symbol/move-symbol.ts)
  │   ├─ refuse
  │   │     SYMBOL_NOT_FOUND, NOT_SUPPORTED for `export { }`, SYMBOL_EXISTS without force
  │   ├─ prepare the destination
  │   │     force: drop its declaration of the name
  │   │     drop its import of the symbol, renaming an alias back to the symbol's name
  │   ├─ useDestinationNames()
  │   │     rename the source's aliases of the destination's exports that the declaration uses
  │   ├─ repointReExports()
  │   │     `export { X } from` the source → from the destination
  │   ├─ moveToFile()
  │   │     getEditsForRefactor("Move to file", { targetFile })
  │   │     no edits: NOT_SUPPORTED, the destination is not a TypeScript or JavaScript file
  │   │     apply the edits to each file inside the workspace; others go to filesSkipped
  │   │     put the declaration's own text in the destination, after a blank line
  │   │     drop a namespace or default import the destination already had
  │   ├─ drop the destination's imports from itself
  │   ├─ ensureSourceIsAModule()
  │   │     a starred source left with no import and no export gains `export {};`
  │   ├─ forwardThroughStarBarrels()
  │   │     a star barrel that would stop exporting the symbol gains a re-export of it from the destination
  │   ├─ merge each importer's imports of the destination
  │   ├─ write the changed files
  │   └─ invalidateProject(sourceFile), also when the move fails
  ▼ dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  ▼ result { status, filesModified, filesSkipped, typeErrors }
```

## Technical decisions

**Build on TypeScript's refactor (2026-12-22).** The alternative was to go on writing import text by hand and add each missing case: endings, `import type`, aliases, orphaned imports, quotes. The refactor covers those, and also repoints namespace importers and exports a source-local helper that the moved declaration uses. The cost is the fix-ups below.

**This path ties the engine to TypeScript 6.** TypeScript 7.1.2 has no "Move to file" refactor, so moving weaver's engine to TypeScript 7 means replacing it.

**Path endings.** An importer gets the ending its own imports use, which TypeScript works out. For an import added to the source or the destination weaver chooses `importModuleSpecifierEnding`: `"js"` when `module` is one of the Node modes or `allowImportingTsExtensions` is on, and `"auto"` otherwise. TypeScript turns `"js"` into `.ts` when `allowImportingTsExtensions` is on. With `"auto"`, a file with no imports in such a project would get a path with no ending, which Node can't load. Known limit: a source or destination that writes `.js` in an `allowImportingTsExtensions` project gets `.ts` in the import added to it.

**Quotes.** The refactor takes one quote style for all files, so weaver asks once for each style and picks per file. A file's style is that of its first string literal, or of the source's when it has none.

**A star barrel gains a named re-export (2027-01-01).** A star barrel is a file holding `export * from` the source. It exported the symbol before the move and must still export it after. Repointing the barrel's importers was rejected: it changes what the barrel exports, so a name another module re-exports through it stops resolving, and it misses a consumer outside the workspace. Removing the star was rejected because it drops the source's side effects and its other exports. Only a barrel that stars the source directly needs the line, because a barrel that stars that one gets the symbol from it. The [command page](../commands/move-symbol.md#output) says when the line is added and when it is an `export type`. A barrel that exports the name explicitly gets no line, even when that export is type-only, because TypeScript rejects two explicit exports of one name (TS2300, or TS2484 beside the barrel's own declaration). A source that still exports the name, as the other half of a merged `interface` and `const`, gives its barrels no line either, because the line would shadow that half. A symbol that is only a type needs `export type { X }`, because `isolatedModules` rejects `export { X }` for it with TS1205, and a JavaScript barrel gets no line at all in that case, since `export type` is a syntax error there.

**A starred source stays a module (2027-01-01).** When a move leaves the source with no import and no export, TypeScript stops treating it as a module, and every file that stars it fails with TS2306. weaver appends `export {};` to the source. Removing the stars instead would leave a barrel outside the workspace broken.

**The declaration's text comes from the source.** The refactor reprints the declaration with its own indentation and punctuation. weaver discards that insertion and appends the text the refactor removes from the source, with the comments attached to it. A comment that a blank line separates from the declaration, such as a licence or a section heading, stays in the source. So does a comment that a tool reads for the whole file: `/*! … */`, `// @ts-check`, `// @ts-nocheck` and `/// <reference … />`.

**Line endings.** Each file keeps its own. A new destination takes the source's.

**JavaScript importers.** A project without `allowJs` leaves `.js` files out of the program, although they may import the source, so when the project holds `.js` or `.jsx` files and does not already set `allowJs`, the move turns it on for the project it is about to discard. A project with no JavaScript files skips this, since turning it on makes TypeScript build the program again, which costs about a second on weaver's own code. TypeScript 6.0.2 ignores the new setting until the project's file list changes, so the move also adds an empty file to that project, in memory only.

## Gotchas

- **TypeScript 6.0.2 carries `import * as path from "node:path"` across as `import type * as path`,** even when the declaration calls through it. The same happens to a default import of an `export =` module. `settleModuleBindings` makes a default or namespace import a value import when the declaration uses it as a value.
- **TypeScript 6.0.2 throws "Changes overlap"** when it moves the first statement from below a comment and adds an import to the source. `moveToFile` takes all the comments above that statement off before asking, then puts each back in the source or above the declaration.
- **The refactor adds a second copy of a namespace or default import the destination already has,** above or below it. `settleModuleBindings` drops the copy, which it knows by the text TypeScript inserted.
- **The refactor leaves re-exports alone.** `repointReExports` repairs `export { X } from` the source, and `forwardThroughStarBarrels` repairs `export * from` it. Nothing repairs `export * as ns from` it, so `ns.<symbol>` breaks. The response reports no type error, because the check reads only modified files and the move doesn't modify the file that uses `ns.<symbol>`. `starExportsOf` skips namespace exports, so `ensureSourceIsAModule` doesn't run for a source that only `export * as ns` reaches. If the move leaves that source with no import or export, the re-export fails with TS2306, also unreported.
- **ts-morph's `insertStatements` writes the project's newline kind, not the file's,** so a CRLF file gains an LF line. Call `matchNewLine` on the file before inserting.
- **ts-morph's `insertStatements` puts a new statement before the comments trailing the statement above,** so a re-export added below a star would take the star's comments. `addForward` inserts the line by text position instead, after the last of them.
- **The refactor adds no import for what the declaration used from the destination,** so a name the source gave it is undefined there. `useDestinationNames` first renames an alias (`import { y as why } from "./b"`, moved into `b`) to the destination's name throughout the source. It leaves the alias alone when the source uses the destination's name for something else, because the rename could then change what the code reads. In that case, and for a default or namespace import of the destination, the declaration keeps the undefined name and the response reports the type error.
- **ts-morph 28.0.0's `ImportDeclaration.remove()` also takes the blank line beside it** when the import is the first or last. `removeImportLines` removes only the import's own line.
- **An added import has a semicolon in a new file,** even when the source uses none: TypeScript decides by the file it writes to.
