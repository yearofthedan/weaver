# refuses a symbol exported through an export list

`export { localFn }` is not a direct exported declaration.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/reexport.ts
const localFn = (): number => 42;

export { localFn };
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/reexport.ts", "symbolName": "localFn", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "Symbol 'localFn' in src/reexport.ts is not a direct export. Re-exports via 'export { }' are not supported."
}
```

```ts src/reexport.ts
const localFn = (): number => 42;

export { localFn };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
