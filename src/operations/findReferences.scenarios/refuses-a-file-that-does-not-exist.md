# refuses a file that does not exist

## Given

a project without the named file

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
weaver find-references '{"file": "src/missing.ts", "line": 1, "col": 1}'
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
