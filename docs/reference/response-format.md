# Response format

Every weaver command returns a JSON object on stdout. This page documents the fields that every command shares; per-command extras (e.g. `replacementCount`, `nameMatches`) are in the matching [command page](../commands/).

## status field

Every response contains `status`:

| Value | Meaning | When |
| --- | --- | --- |
| `"success"` | Operation completed cleanly | No errors, or `checkTypeErrors: false`, or zero files modified. |
| `"warn"` | Operation completed, but not every written file came back clean | `typeErrorCount > 0`, or `filesNotTypeChecked` is non-empty, after post-write diagnostics. |
| `"error"` | Operation failed | Validation, boundary, engine, or internal error. See [error codes](./error-codes.md). |

Exit codes from CLI invocations: `0` for `success` or `warn`, `1` for `error` or any CLI-level failure.

## Mutating operations

Successful write:

```json
{
  "status": "success",
  "filesModified": ["src/components/Button.ts", "src/main.ts"],
  "filesSkipped": []
}
```

With type errors after the write:

```json
{
  "status": "warn",
  "filesModified": ["src/a.ts"],
  "filesSkipped": [],
  "typeErrors": [
    { "file": "src/a.ts", "line": 3, "col": 7, "code": 2322, "message": "Type 'string' is not assignable to type 'number'." }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

| Field | Description |
| --- | --- |
| `filesModified` | Absolute paths of files written. |
| `filesSkipped` | Files the operation would have written but skipped because they fell outside the workspace boundary. Agents should surface this to the user. |
| `typeErrors` | Diagnostics for `filesModified`. Up to 100 entries; the answering engine reports for the extensions it handles and the paths its program holds. |
| `typeErrorCount` | True total even when capped. |
| `typeErrorsTruncated` | `true` when the cap was hit. |
| `filesNotTypeChecked` | The TypeScript files among `filesModified` (`.ts`, `.tsx`, `.mts`, `.cts`) that weaver could not check. Nothing was checked for them, so a clean `typeErrors` says nothing about them. |

A file lands here for one of three reasons: no candidate config names it or reaches it through an
import; the candidate that would judge it sets an option TypeScript 7 removed (TS5102 or TS5108, such
as `baseUrl` or `moduleResolution: node`), so no program can be built under it; or the compiler
process failed to start or died.

The first reason is not the same as "no tsconfig covers it": the walk considers at most 20 configs, and
a `tsconfig*.json` sibling only when the config it parses to declares `files` or `include` (an
`extends` target's own declaration counts) — so a config the walk did not reach, or one whose coverage
arrives through an `extends` target weaver could not read, can still cover a file listed here, and
that file can instead be judged under another candidate's options.

The second reason is why a file a later candidate does reach is still listed: the refused program may
have lost a file it owns, so the walk stops at that config rather than reporting what another one saw.

`status` is `warn` when `typeErrors` holds an error, or when `filesNotTypeChecked` is non-empty — a
file nobody checked is not a clean result, and a project with no tsconfig checking it is the case
that makes this common.

`checkTypeErrors: false` on the input suppresses post-write diagnostics — `typeErrors`,
`typeErrorCount`, `typeErrorsTruncated` and `filesNotTypeChecked` are omitted, and `status` stays
`success`.

## Read-only operations

```json
{
  "status": "success",
  "symbolName": "verify",
  "references": [
    { "file": "/repo/src/api.ts", "line": 5, "col": 3, "length": 6 }
  ]
}
```

Read-only commands (`find-references`, `find-importers`, `get-definition`, `search-text`) carry their result under a command-specific field — see the relevant [command page](../commands/) for the exact shape.

Read-only results are never filtered to the workspace boundary. Hiding cross-package references would be worse than showing them.

## Failure

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "No symbol at line 5, col 10 in /repo/src/api.ts"
}
```

| Field | Description |
| --- | --- |
| `error` | Stable machine-readable code. Branch on this — see [error codes](./error-codes.md) for the full list. |
| `message` | Human-readable description. May change between versions; do not parse. |
| `stack` | Present only on `INTERNAL_ERROR`. See below. |

### `INTERNAL_ERROR`

`INTERNAL_ERROR` means weaver itself failed, rather than the request being wrong. Only this code carries a `stack`:

```json
{
  "status": "error",
  "error": "INTERNAL_ERROR",
  "message": "TypeError during 'moveFile': Cannot read properties of undefined (reading 'getSourceFile')",
  "stack": "    at tsMoveFile (/opt/weaver/dist/ts-engine/move-file/move-file.js:42:19)\n    at async moveFile (/opt/weaver/dist/operations/moveFile.js:20:5)"
}
```

The `message` names the operation and the error class; `stack` carries up to 10 frame lines with workspace paths stripped. Include both verbatim in a bug report — no flag has to be set in advance to obtain them.

## Common conventions

- All paths in responses are absolute.
- All `line`/`col` positions are 1-based (LSP convention).
- Lists in responses are returned in deterministic order (file path, then position).
