# reports a name only a local export statement mentions as not found

`export { foo }` naming something the file never declares is neither a declaration this
operation can act on nor a re-export from another module — the name is simply absent.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export { foo };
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
export { foo };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
