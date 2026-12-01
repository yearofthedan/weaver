# reports an enum name as not found

Enums are outside the supported declaration forms. Reporting the name as absent keeps the
operation's answer honest — a half-supported form that silently did nothing would be worse
than a clear miss.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
enum Foo {}
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "Foo", "exported": true}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "Symbol 'Foo' not found as a top-level declaration in src/a.ts"
}
```

```ts src/a.ts
enum Foo {}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
