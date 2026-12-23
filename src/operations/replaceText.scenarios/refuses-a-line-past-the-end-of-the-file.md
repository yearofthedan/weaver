# refuses a line past the end of the file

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
weaver replace-text '{"edits": [{"file": "src/utils.ts", "line": 5, "col": 1, "oldText": "greetUser", "newText": "x"}]}'
```

## Then

```json
{
  "status": "error",
  "error": "TEXT_MISMATCH",
  "message": "Line 5 is out of range in src/utils.ts"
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
