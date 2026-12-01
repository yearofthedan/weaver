# refuses a name exported only via a trailing export statement

Removing the export keyword from the declaration would do nothing — the trailing
`export { foo };` still exposes the name — so the operation refuses rather than pretending
the visibility changed.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
const foo = 1;
export { foo };
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "Symbol 'foo' in src/a.ts is exported by a separate 'export { }' statement. Only the 'export' keyword on a declaration is supported."
}
```

```ts src/a.ts
const foo = 1;
export { foo };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
