# reports no symbol for a line past the end of the file

## Given

a three-line file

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
weaver find-references '{"file": "src/utils.ts", "line": 999, "col": 1}'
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
