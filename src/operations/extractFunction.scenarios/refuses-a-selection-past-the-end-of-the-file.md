# refuses a selection past the end of the file

The selection ends on a line the file does not have, so it cannot be turned into an offset.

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
weaver extract-function '{"file": "src/target.ts", "startLine": 2, "startCol": 3, "endLine": 9, "endCol": 1, "functionName": "myFn"}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "Line 9 out of range (file has 4 line(s))"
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
