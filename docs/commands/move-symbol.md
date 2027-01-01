# move-symbol

Move a named export from one file to another and update every importer project-wide. More precise than [`move-file`](./move-file.md) (whole file), safer than manual cut-paste plus [`replace-text`](./replace-text.md) (no missed importers).

## When to use

- Relocating one declaration (function, class, type, const) to a different module.
- The symbol is a top-level `export` in the source file.

Pick [`move-file`](./move-file.md) when the whole file should move. Pick a manual cut-paste only when nothing imports the symbol.

## Synopsis

```bash
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "calculateTotal", "destFile": "src/math/totals.ts"}'
```

## Inputs

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `sourceFile` | string | yes | File currently containing the export. |
| `symbolName` | string | yes | Valid JS/TS identifier. The exported symbol to move. |
| `destFile` | string | yes | Target file. Created if it doesn't exist. |
| `force` | boolean | no | Default `false`. If `true`, replaces a same-named declaration in `destFile`. |
| `checkTypeErrors` | boolean | no | Default `true`. Run post-write type diagnostics on `filesModified`. |

## Output

```json
{
  "status": "success",
  "filesModified": ["src/utils.ts", "src/math/totals.ts", "src/main.ts"],
  "filesSkipped": []
}
```

`filesModified` lists the source, destination, and every importer rewritten. See [response format](../reference/response-format.md).

Imports and re-exports of the symbol keep the ending (`./a`, `./a.js`, `./a.ts`), quotes and alias of the ones they replace. An import that only the moved declaration used goes with it, and a non-exported declaration it uses is exported from the source so the destination can import it. The declaration keeps its text and the comments attached to it.

A file that re-exports the source with `export * from` gains a named re-export of the symbol from `destFile` after the star, unless it already exports that name another way: its own declaration, an `export { … }` or `export * as` of that name, or another star that still resolves to the moved declaration. An `export type *` doesn't count when the file exported the symbol as a value. The new line keeps the star's path ending, quotes and semicolon. It is an `export type` when the symbol is only a type (an interface, a type alias, or a namespace holding only types), or when every star of the source in that file is `export type *`. If the move leaves a source re-exported this way with no imports or exports, the source gains `export {};` so that it stays a module.

## Error codes

`FILE_NOT_FOUND`, `SYMBOL_NOT_FOUND`, `SYMBOL_EXISTS`, `NOT_SUPPORTED`, `WORKSPACE_VIOLATION`, `VALIDATION_ERROR`. See [error codes](../reference/error-codes.md).

`SYMBOL_EXISTS` is returned when `destFile` already declares a symbol with the same name and `force` is not set; no files are modified.

## Examples

Move and overwrite an existing same-named declaration:

```bash
weaver move-symbol '{"sourceFile":"src/a.ts","symbolName":"foo","destFile":"src/b.ts","force":true}'
```

## Limitations

- The symbol must be a direct exported declaration (`export function`, `export const`, `export class`, …). Re-exports via `export { foo }` return `NOT_SUPPORTED`.
- Class methods are not supported — top-level exports only.
- `destFile` must be a TypeScript or JavaScript file inside the workspace. Any other extension returns `NOT_SUPPORTED`.
- A file outside the workspace that re-exports the source with `export * from` is left unchanged, so it stops exporting the symbol. It is listed in `filesSkipped`.
- If a file re-exports the source with `export * as ns from`, `ns.<symbolName>` stops resolving and the response doesn't report the error. If the move leaves the source with no imports or exports, the re-export itself fails too, with TS2306. Run `tsc --noEmit -p <tsconfig>` after such a move.
- A `.js`, `.jsx`, `.mjs` or `.cjs` file that re-exports the source with `export * from` gains no line when the symbol is only a type, because `export type { X } from` is a syntax error in JavaScript. The file stops exporting the symbol, and the response doesn't report it. Run `tsc --noEmit -p <tsconfig>` after such a move.
- If the source exports an `interface` and a `const` under the same name, only the first one moves. A file that re-exports the source with `export * from` then stops exporting that half, and the response doesn't report the error. Run `tsc --noEmit -p <tsconfig>` after such a move.

→ Internals: [docs/internals/move-symbol.md](../internals/move-symbol.md)
