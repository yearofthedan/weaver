# adjacent matches are each reported

The search resumes right after a match, so aaaa holds two matches of aa, not one or three.

## Given

```ts adjacent.ts
aaaa
```

## When

```sh
weaver search-text '{"pattern": "aa"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "adjacent.ts",
      "line": 1,
      "col": 1,
      "matchText": "aa"
    },
    {
      "file": "adjacent.ts",
      "line": 1,
      "col": 3,
      "matchText": "aa"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```ts adjacent.ts
aaaa
```
