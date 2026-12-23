# an exclude glob leaves matching files out

## Given

```md docs/archive/old.md
foo
```

```ts src/a.ts
foo
```

## When

```sh
weaver search-text '{"pattern": "foo", "excludeGlob": "docs/archive/**"}'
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
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```md docs/archive/old.md
foo
```

```ts src/a.ts
foo
```
