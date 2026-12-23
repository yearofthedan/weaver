# refuses an edit outside the workspace

The path is refused before it is read, so `oldText` not matching makes no difference.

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
weaver replace-text '{"edits": [{"file": "/etc/passwd", "line": 1, "col": 1, "oldText": "no-such-text", "newText": "x"}]}'
```

## Then

```json
{
  "status": "error",
  "error": "WORKSPACE_VIOLATION",
  "message": "edits[].file is outside the workspace: /etc/passwd"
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
