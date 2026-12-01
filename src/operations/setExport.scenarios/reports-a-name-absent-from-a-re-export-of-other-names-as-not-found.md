# reports a name absent from a re-export of other names as not found

A re-export in the file only blocks the name it actually carries; a different name is still
absent rather than unsupported.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/other.ts
export function bar() {
  return 2;
}
```

```ts src/a.ts
export { bar } from "./other";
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
export { bar } from "./other";
```

```ts src/other.ts
export function bar() {
  return 2;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
