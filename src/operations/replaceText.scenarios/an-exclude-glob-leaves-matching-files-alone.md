# an exclude glob leaves matching files alone

## Given

```md docs/archive/old.md
v1
```

```ts src/a.ts
export const version = "v1";
```

## When

```sh
weaver replace-text '{"pattern": "v1", "replacement": "v2", "excludeGlob": "docs/archive/**"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts"
  ],
  "replacementCount": 1,
  "typeErrors": "none"
}
```

```md docs/archive/old.md
v1
```

```ts src/a.ts
export const version = "v2";
```
