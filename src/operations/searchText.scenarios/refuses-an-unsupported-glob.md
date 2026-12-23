# refuses an unsupported glob

Character classes are not supported, and the call fails rather than returning no matches.

## Given

```ts src/app.ts
const x = 1;
```

## When

```sh
weaver search-text '{"pattern": "x", "glob": "src/[abc].ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "INVALID_GLOB",
  "message": "Unsupported glob syntax: \"src/[abc].ts\" (brace groups like {a,b} are supported; character classes [...], nested braces, and unbalanced braces are not)"
}
```

```ts src/app.ts
const x = 1;
```
