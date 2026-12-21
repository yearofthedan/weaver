# dispatches a search pattern as the literal string, not a resolved path

searchText declares no path params, so the pattern must reach the search exactly as written.
If the runner joined it onto the workspace root, nothing in the file would match and the
match list would come back empty.

## Given

a single source file whose content holds the literal string foo once

```ts src/target.ts
const foo = 1;
```

## When

```sh
weaver search-text '{"pattern": "foo"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/target.ts",
      "line": 1,
      "col": 7,
      "matchText": "foo"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```ts src/target.ts
const foo = 1;
```
