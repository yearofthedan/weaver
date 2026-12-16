# a mismatch in a later file leaves every file unchanged

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
const first = MARKER;
```

```ts src/b.ts
const second = MARKER_TOO;
```

## When

```sh
weaver replace-text '{"edits": [{"file": "src/a.ts", "line": 1, "col": 15, "oldText": "MARKER", "newText": "1"}, {"file": "src/b.ts", "line": 1, "col": 16, "oldText": "MARKER_TWO", "newText": "2"}]}'
```

## Then

```json
{
  "status": "error",
  "error": "TEXT_MISMATCH",
  "message": "Text mismatch at src/b.ts:1:16 — expected \"MARKER_TWO\", found \"MARKER_TOO\""
}
```

```ts src/a.ts
const first = MARKER;
```

```ts src/b.ts
const second = MARKER_TOO;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
