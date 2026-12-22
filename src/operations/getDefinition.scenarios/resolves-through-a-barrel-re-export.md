# resolves through a barrel re-export to the declaration

## Given

a function imported through a barrel that re-exports it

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

```ts src/index.ts
export * from "./utils";
```

```ts src/main.ts
import { greetUser } from "./index";

console.log(greetUser("World"));
```

## When

```sh
weaver get-definition '{"file": "src/main.ts", "line": 3, "col": 13}'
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

```ts src/index.ts
export * from "./utils";
```

```ts src/main.ts
import { greetUser } from "./index";

console.log(greetUser("World"));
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
