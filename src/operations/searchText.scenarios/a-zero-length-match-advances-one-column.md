# a zero-length match advances one column

An empty pattern matches at every position on the line, including after its last character, without looping.

## Given

```ts src/short.ts
ab
```

## When

```sh
weaver search-text '{"pattern": "(?:)"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/short.ts",
      "line": 1,
      "col": 1,
      "matchText": ""
    },
    {
      "file": "src/short.ts",
      "line": 1,
      "col": 2,
      "matchText": ""
    },
    {
      "file": "src/short.ts",
      "line": 1,
      "col": 3,
      "matchText": ""
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```ts src/short.ts
ab
```
