# refuses to rename a string literal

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
weaver rename '{"file": "src/utils.ts", "line": 2, "col": 12, "newName": "foo"}'
```

## Then

```json
{
  "status": "error",
  "error": "RENAME_NOT_ALLOWED",
  "message": "You cannot rename this element."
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
