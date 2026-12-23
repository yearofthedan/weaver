# refuses an edit to a sensitive file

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

```sh .env
KEY=value
```

## When

```sh
weaver replace-text '{"edits": [{"file": ".env", "line": 1, "col": 1, "oldText": "KEY", "newText": "SECRET"}]}'
```

## Then

```json
{
  "status": "error",
  "error": "SENSITIVE_FILE",
  "message": "file is sensitive and cannot be modified: .env"
}
```

```env .env
KEY=value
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
