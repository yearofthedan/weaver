# an empty edits array is a no-op

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
const value = MARKER;
```

## When

```sh
weaver replace-text '{"edits": []}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [],
  "replacementCount": 0
}
```

Unchanged: tsconfig.json, src/lib.ts
