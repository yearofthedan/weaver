# refuses an invalid regex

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
weaver replace-text '{"pattern": "[bad", "replacement": "x"}'
```

## Then

```json
{
  "status": "error",
  "error": "PARSE_ERROR",
  "message": "Invalid regex pattern: [bad"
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
