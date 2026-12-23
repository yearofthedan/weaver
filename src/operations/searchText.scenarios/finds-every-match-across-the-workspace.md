# finds every match across the workspace

Each match carries its 1-based line and column and the matched text, and no surroundingText when no context was asked for.

## Given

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
weaver search-text '{"pattern": "greetUser"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/main.ts",
      "line": 1,
      "col": 10,
      "matchText": "greetUser"
    },
    {
      "file": "src/main.ts",
      "line": 3,
      "col": 13,
      "matchText": "greetUser"
    },
    {
      "file": "src/utils.ts",
      "line": 1,
      "col": 17,
      "matchText": "greetUser"
    }
  ],
  "truncated": false,
  "filesSkipped": []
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
