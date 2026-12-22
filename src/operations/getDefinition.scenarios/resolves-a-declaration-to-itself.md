# resolves a declaration to itself

## Given

a function declaration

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
weaver get-definition '{"file": "src/utils.ts", "line": 1, "col": 17}'
```

## Then

```json
{
  "status": "success",
  "symbolName": "greetUser",
  "definitions": [
    {
      "file": "src/utils.ts",
      "line": 1,
      "col": 17,
      "length": 9
    }
  ]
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
