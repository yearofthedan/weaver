# refuses a clash when force is false

`force: false` behaves as if `force` were left out.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const FOO = 1;
```

```ts src/b.ts
export const FOO = 42;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "FOO", "destFile": "src/b.ts", "force": false}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_EXISTS",
  "message": "Symbol 'FOO' already exists as an export in src/b.ts. Pass force: true to replace the existing declaration with the source version."
}
```

```ts src/a.ts
export const FOO = 1;
```

```ts src/b.ts
export const FOO = 42;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
