# refuses line zero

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

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

## When

```sh
weaver replace-text '{"edits": [{"file": "src/utils.ts", "line": 0, "col": 1, "oldText": "greetUser", "newText": "x"}]}'
```

## Then

```json
{
  "status": "error",
  "error": "VALIDATION_ERROR",
  "message": "Too small: expected number to be >0"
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
