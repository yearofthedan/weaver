# refuses an unsupported glob

## Given

```ts src/app.ts
const x = 1;
```

## When

```sh
weaver replace-text '{"pattern": "x", "replacement": "y", "glob": "src/[abc].ts"}'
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
