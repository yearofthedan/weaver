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
  "status": "warn",
  "filesModified": [
    "src/a.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 1,
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/a.ts"
  ]
}
```

```md docs/archive/old.md
v1
```

```ts src/a.ts
export const version = "v2";
```
