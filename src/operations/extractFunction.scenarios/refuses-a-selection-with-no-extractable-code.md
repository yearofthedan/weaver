# refuses a selection with no extractable code

A selection on the `export` keyword covers no statement, so the compiler offers no Extract Symbol refactor and the file is left alone.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function run(): number {
  return 1;
}
```

## When

```sh
weaver extract-function '{"file": "src/target.ts", "startLine": 1, "startCol": 1, "endLine": 1, "endCol": 1, "functionName": "myFn"}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "No extractable code at the given selection"
}
```

```ts src/target.ts
export function run(): number {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
