# max results truncates the list

The file holds three matches, so a cap of two stops the search and sets truncated.

## Given

```ts src/a.ts
foo
foo
foo
```

## When

```sh
weaver search-text '{"pattern": "foo", "maxResults": 2}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/a.ts",
      "line": 1,
      "col": 1,
      "matchText": "foo"
    },
    {
      "file": "src/a.ts",
      "line": 2,
      "col": 1,
      "matchText": "foo"
    }
  ],
  "truncated": true,
  "filesSkipped": []
}
```

```ts src/a.ts
foo
foo
foo
```
