# resolves a relative edit path against the workspace root

`edits[].file` is a path param nested inside an array, so it is resolved against the
workspace root: `src/lib.ts` names `<root>/src/lib.ts`, whatever the process cwd is, and
the write lands on that file.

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
weaver replace-text '{"edits": [{"file": "src/lib.ts", "line": 1, "col": 15, "oldText": "MARKER", "newText": "1"}]}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/lib.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 1,
  "typeErrors": "none"
}
```

```ts src/lib.ts
const value = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
