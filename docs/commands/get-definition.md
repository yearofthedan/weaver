# get-definition

Jump from a usage to its declaration — resolves through re-exports, barrel files, and declaration files to the actual definition site. Same as "go to definition" in an IDE.

Read-only.

## When to use

- "Where is this function/type defined?"
- Resolving an unfamiliar import to its declaration without text-searching by name.

Pick [`search-text`](./search-text.md) only when path-aware resolution doesn't matter.

## Synopsis

```bash
weaver get-definition '{"file": "src/main.ts", "line": 12, "col": 8}'
```

## Inputs

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `file` | string | yes | File containing the usage. Inside the workspace. |
| `line` | integer | yes | 1-based line of the symbol. |
| `col` | integer | yes | 1-based column of the symbol. |

## Output

```json
{
  "status": "success",
  "symbolName": "authenticate",
  "definitions": [
    { "file": "/repo/src/utils.ts", "line": 5, "col": 10, "length": 12 }
  ]
}
```

Most symbols resolve to a single definition. A call to an overloaded function resolves to the signature it matches; a merged declaration, such as an interface declared twice, returns each declaration. A position with no symbol is a `SYMBOL_NOT_FOUND` error, not an empty list. See [response format](../reference/response-format.md).

## Error codes

`FILE_NOT_FOUND`, `SYMBOL_NOT_FOUND`, `WORKSPACE_VIOLATION`, `VALIDATION_ERROR`. See [error codes](../reference/error-codes.md).

## Examples

```bash
weaver get-definition '{"file": "/repo/src/main.ts", "line": 12, "col": 8}'
```

## Limitations

- Definitions in `.d.ts` files point to the type declaration, not the JavaScript runtime value.
- Symbols resolving to a built-in or `node_modules` type return paths inside `node_modules` — this is correct and not filtered.
- A file added outside weaver is visible about 200 ms later, once the file watcher reports it. Edits to existing files are visible at once, with [a few exceptions](../internals/watcher.md#check-at-request-start).

→ Internals: [docs/internals/get-definition.md](../internals/get-definition.md)
