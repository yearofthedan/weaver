# applies two edits to the same file

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
const first = MARKER;
const second = MARKER_TWO;
```

## When

```sh
weaver replace-text '{"edits": [{"file": "src/lib.ts", "line": 1, "col": 15, "oldText": "MARKER", "newText": "1"}, {"file": "src/lib.ts", "line": 2, "col": 16, "oldText": "MARKER_TWO", "newText": "2"}]}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/lib.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 2,
  "typeErrors": "none"
}
```

```ts src/lib.ts
const first = 1;
const second = 2;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
