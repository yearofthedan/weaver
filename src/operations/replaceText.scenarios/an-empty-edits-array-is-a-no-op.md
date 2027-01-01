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
  "filesSkipped": [],
  "replacementCount": 0
}
```

```ts src/lib.ts
const value = MARKER;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
