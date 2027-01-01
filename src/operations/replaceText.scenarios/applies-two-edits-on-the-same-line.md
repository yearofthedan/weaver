# applies two edits on the same line

Edits on one line apply right to left, so the earlier column's offset still holds.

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
weaver replace-text '{"edits": [{"file": "src/utils.ts", "line": 1, "col": 17, "oldText": "greetUser", "newText": "hi"}, {"file": "src/utils.ts", "line": 1, "col": 27, "oldText": "name", "newText": "user"}]}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 2,
  "typeErrors": "none"
}
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

```ts src/utils.ts
export function hi(user: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
