# find-references

Discover every usage of a symbol — who calls this function, who reads this variable, who implements this interface — through the compiler's reference graph rather than text matching.

Read-only.

## When to use

- Before changing a function signature, type, or class — see who breaks.
- Auditing dead code or "is this still used?" questions.

Pick [`search-text`](./search-text.md) only when you need text-level matches (string literals, comments). Pick [`find-importers`](./find-importers.md) when you only care about which files import a given file.

## Synopsis

```bash
weaver find-references '{"file": "src/utils.ts", "line": 5, "col": 10}'
```

## Inputs

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `file` | string | yes | File containing the symbol. Inside the workspace. |
| `line` | integer | yes | 1-based line of the symbol. |
| `col` | integer | yes | 1-based column of the symbol. |

## Output

```json
{
  "status": "success",
  "symbolName": "authenticate",
  "references": [
    { "file": "/repo/src/utils.ts", "line": 5, "col": 10, "length": 12 },
    { "file": "/repo/src/api.ts", "line": 12, "col": 3, "length": 12 }
  ]
}
```

The declaration site is included, as are imports and re-exports of the symbol. A position with no symbol is a `SYMBOL_NOT_FOUND` error, not an empty list. See [response format](../reference/response-format.md).

## Error codes

`FILE_NOT_FOUND`, `SYMBOL_NOT_FOUND`, `WORKSPACE_VIOLATION`, `VALIDATION_ERROR`. See [error codes](../reference/error-codes.md).

## Examples

```bash
weaver find-references '{"file": "/repo/src/api.ts", "line": 14, "col": 22}'
```

## Limitations

- Results may include references in files outside the workspace if those files are in the project graph (no filtering on read-only output — would silently hide cross-package uses).
- `.js`/`.jsx` references are returned only when those files are in the project graph (`tsconfig allowJs`).

→ Internals: [docs/internals/find-references.md](../internals/find-references.md)
