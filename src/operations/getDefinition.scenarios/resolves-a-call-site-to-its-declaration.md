# resolves a call site to the declaration in another file

## Given

a function called from another file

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

```ts src/main.ts
import { greetUser } from "./utils";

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

```ts src/main.ts
import { greetUser } from "./utils";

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
