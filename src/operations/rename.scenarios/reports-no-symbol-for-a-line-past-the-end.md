# reports no symbol for a line past the end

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
weaver rename '{"file": "src/utils.ts", "line": 999, "col": 1, "newName": "foo"}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_NOT_FOUND",
  "message": "No symbol at line 999, col 1 in src/utils.ts"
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
