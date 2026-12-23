# context is clamped to the file

A context wider than the file stops at its first and last lines, and the trailing newline adds no empty line.

## Given

```ts src/three.ts
line1
MATCH
line3
```

## When

```sh
weaver search-text '{"pattern": "MATCH", "context": 5}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/three.ts",
      "line": 2,
      "col": 1,
      "matchText": "MATCH",
      "surroundingText": "line1\nMATCH\nline3"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```ts src/three.ts
line1
MATCH
line3
```
