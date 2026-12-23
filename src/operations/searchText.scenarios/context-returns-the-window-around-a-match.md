# context returns the window around a match

With context 1, surroundingText holds the line before, the match line and the line after, and nothing more.

## Given

```ts src/five.ts
line1
line2
MATCH
line4
line5
```

## When

```sh
weaver search-text '{"pattern": "MATCH", "context": 1}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/five.ts",
      "line": 3,
      "col": 1,
      "matchText": "MATCH",
      "surroundingText": "line2\nMATCH\nline4"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```ts src/five.ts
line1
line2
MATCH
line4
line5
```
