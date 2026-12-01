# reports a completely absent name as not found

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
weaver set-export '{"file": "src/a.ts", "symbolName": "doesNotExist", "exported": true}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "Symbol 'doesNotExist' not found as a top-level declaration in src/a.ts"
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
