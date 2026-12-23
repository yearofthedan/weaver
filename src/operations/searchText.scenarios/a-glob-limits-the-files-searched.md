# a glob limits the files searched

utils.ts also holds greetUser, so a match from it would mean the glob was ignored.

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
weaver search-text '{"pattern": "greetUser", "glob": "**/main.ts"}'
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
