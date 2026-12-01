# refuses a file that does not exist, leaving the workspace alone

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function foo() {
  return 1;
}
```

## When

```sh
weaver set-export '{"file": "src/missing.ts", "symbolName": "foo", "exported": true}'
```

## Then

```json
{
  "status": "error",
  "error": "FILE_NOT_FOUND",
  "message": "File not found: src/missing.ts"
}
```

```ts src/a.ts
function foo() {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
