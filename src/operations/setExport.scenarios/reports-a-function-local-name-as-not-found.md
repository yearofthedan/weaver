# reports a function-local name as not found

A local binding inside a function shares no visibility with the module, so it must read the
same as a name that never appears at all.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function outer() {
  const foo = 1;
  return foo;
}
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": true}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "Symbol 'foo' not found as a top-level declaration in src/a.ts"
}
```

```ts src/a.ts
function outer() {
  const foo = 1;
  return foo;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
