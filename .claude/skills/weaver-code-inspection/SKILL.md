---
name: weaver-code-inspection
description: Any symbol question — "where is X used / who calls X?", "where is X defined?" — use instead of grep for a symbol's usages. Finds all references to a named symbol (function, variable, type) at a position, and jumps to a definition through re-exports. For free-text, comment, or string search (e.g. TODO), use weaver-search-and-replace.
---

# Code Inspection

**Match the task to a row and run the command in the middle — do not reach for the tool in the "Never" column, even mid-task, even right after running `grep`/`find` for something else.**

| If the task is… | Run | Never |
|---|---|---|
| "which files import `<file>`?" | `weaver find-importers` | `grep`/`find` for `import`/`from` lines |
| "where is `<symbol>` used? who calls it?" | `weaver find-references` | `grep` for the name |
| "where is `<symbol>` defined?" | `weaver get-definition` | open the file to read it |

These see through re-exports, barrel `index.ts` files, and type-only imports that grep misses, and they're scope-aware so they won't match unrelated identifiers with the same name.

## Running weaver

`weaver` is a JavaScript package — `@yearofthedan/weaver` on npm — installed as a project dependency or globally, and run from the shell like any other command-line program. Invoke it however your project exposes it: `weaver …`, `pnpm exec weaver …`, `npx @yearofthedan/weaver …`, or `yarn weaver …`.

## Trust the response

`find-references` and `find-importers` return the **exhaustive** set of matches across re-exports and barrels. **Do not grep afterward to "double-check"** — the response is the proof. If grep would have caught something the tool missed, that's a bug to file, not a workflow.

## Find all references to a symbol

```bash
weaver find-references '{"file": "/abs/path/src/a.ts", "line": 10, "col": 5}'
```

Returns `{file, line, col}` for every reference — including through re-exports and barrel files. Use before deleting or significantly modifying a symbol to understand the blast radius, or during a review to find all callers without writing a regex.

**Instead of:**
```bash
grep -r "resolveDeclarationStatement" src/
```
**Use `find-references`** — it won't return string literals, comments, or unrelated identifiers with the same name.

## Find all files that import a file

**To learn which files import a file, run `weaver find-importers` — never `grep`/`find` for `import` or `from` lines.**

```bash
weaver find-importers '{"file": "/abs/path/src/utils.ts"}'
```

Returns every file that imports the given file. Use before moving, deleting, or understanding a file's dependents. Empty `references` means nothing imports the file.

**Instead of:**
```bash
grep -rn "from './service'" src/
```
**Use `find-importers`** — grepping import lines misses re-exports, barrel `index.ts` files, and `import type`, and matches unrelated strings that merely contain the path. `find-importers` returns the exact importer set.

## Jump to definition

```bash
weaver get-definition '{"file": "/abs/path/src/a.ts", "line": 10, "col": 5}'
```

Follows through re-exports to the actual declaration. Text grep stops at the re-export.

## When NOT to use

- **Searching for a text pattern** (not a symbol) — use `search-text` (see weaver-search-and-replace skill)

## Errors

- **`DAEMON_STARTING`** — retry after a short delay
- **`SYMBOL_NOT_FOUND`** / **`FILE_NOT_FOUND`** — check coordinates or path
