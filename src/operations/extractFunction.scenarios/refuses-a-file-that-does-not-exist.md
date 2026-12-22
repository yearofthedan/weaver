# refuses a file that does not exist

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
weaver extract-function '{"file": "src/missing.ts", "startLine": 1, "startCol": 1, "endLine": 1, "endCol": 10, "functionName": "myFn"}'
```

## Then

```json
{
  "status": "error",
  "error": "FILE_NOT_FOUND",
  "message": "File not found: src/missing.ts"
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
