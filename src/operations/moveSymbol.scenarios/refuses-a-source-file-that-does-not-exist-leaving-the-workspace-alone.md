# refuses a source file that does not exist, leaving the workspace alone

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
weaver move-symbol '{"sourceFile": "src/missing.ts", "symbolName": "greetUser", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "FILE_NOT_FOUND",
  "message": "File not found: src/missing.ts"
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
