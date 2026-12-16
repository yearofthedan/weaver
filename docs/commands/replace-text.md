# replace-text

Edit text across workspace files. Two modes:

- **Pattern mode** — regex replace-all across the workspace, best-effort per file.
- **Surgical mode** — exact position-verified edits fed from [`search-text`](./search-text.md). Every edit is validated before any file is written.

Works on arbitrary text — not just identifiers. For symbol-level renames use [`rename`](./rename.md) (compiler-aware, scope-safe).

## When to use

- **Pattern mode:** sweeping textual changes (string literals, comment markers, version bumps).
- **Surgical mode:** precise edits where you already know the exact byte positions and the existing text — typically the output of `search-text`.

## Synopsis

Pattern mode:

```bash
weaver replace-text '{"pattern":"oldImportPath","replacement":"newImportPath","glob":"**/*.ts"}'
```

Surgical mode:

```bash
weaver replace-text '{"edits":[{"file":"src/utils.ts","line":5,"col":10,"oldText":"calculateTotal","newText":"computeTotal"}]}'
```

Exactly one mode must be provided — `pattern` + `replacement` *or* `edits`, not both.

## Inputs

### Pattern mode

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `pattern` | string | yes | ECMAScript regex. Same constraints as [`search-text`](./search-text.md). |
| `replacement` | string | yes | Replacement string. `$1`, `$2`, … reference capture groups. |
| `glob` | string | no | Same as `search-text` — supports brace groups like `{ts,js}`. |
| `excludeGlob` | string | no | Path glob to exclude, applied after `glob`. Same syntax and limits as `glob`. Pattern mode only — combining `glob`/`excludeGlob` with `edits` (surgical mode) is rejected with `VALIDATION_ERROR`. |
| `checkTypeErrors` | boolean | no | Default `true`. |

### Surgical mode

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `edits` | object[] | yes | Each edit: `file`, 1-based `line`, `col`, `oldText`, `newText`. `file` is absolute or relative to the workspace root. |
| `checkTypeErrors` | boolean | no | Default `true`. |

`oldText` is verified at `(line, col)` before any write. A mismatch fails the request and no file is modified.

## Output

```json
{
  "status": "success",
  "filesModified": ["src/utils.ts", "src/main.ts"],
  "filesSkipped": [],
  "replacementCount": 7
}
```

`replacementCount` is the total number of replacements across all files. See [response format](../reference/response-format.md).

## Error codes

`PARSE_ERROR`, `REDOS`, `INVALID_GLOB`, `TEXT_MISMATCH`, `WORKSPACE_VIOLATION`, `SENSITIVE_FILE`, `VALIDATION_ERROR`. See [error codes](../reference/error-codes.md).

## Examples

Bump a version string:

```bash
weaver replace-text '{"pattern":"\"version\":\"1\\.0\\.0\"","replacement":"\"version\":\"1.1.0\""}'
```

Apply surgical edits from a `search-text` result:

```bash
weaver replace-text '{"edits":[{"file":"/repo/src/api.ts","line":42,"col":1,"oldText":"old","newText":"new"}]}'
```

## Limitations

- Pattern mode replaces all matches with no per-file or per-match confirmation. Use `search-text` first to preview.
- Pattern mode silently skips files outside the workspace boundary or flagged sensitive.
- Surgical mode validates every edit up front — any validation failure means no file is modified. A write error partway through the writes (for example a read-only file) leaves the files already written as they are and returns `INTERNAL_ERROR`.
- `edits` combined with `glob`/`excludeGlob` is rejected with `VALIDATION_ERROR` — surgical edits already name their target files, so there is nothing for a glob to filter.
- Surgical edits within the same file must not overlap.
- Post-write type checking covers `.ts`/`.tsx`/`.mts`/`.cts` — other types in `filesModified` are silently skipped for type checking.

→ Internals: [docs/internals/replace-text.md](../internals/replace-text.md)
