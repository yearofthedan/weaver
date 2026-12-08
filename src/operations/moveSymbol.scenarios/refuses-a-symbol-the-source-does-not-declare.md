# refuses a symbol the source does not declare

Nothing is written.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "doesNotExist", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "Symbol 'doesNotExist' not found as an export in src/utils.ts"
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
