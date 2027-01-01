# a capture group reaches the replacement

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
weaver replace-text '{"pattern": "(greet)User", "replacement": "$1Person"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/main.ts",
    "src/utils.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 3,
  "typeErrors": "none"
}
```

```ts src/main.ts
import { greetPerson } from "./utils";

console.log(greetPerson("World"));
```

```ts src/utils.ts
export function greetPerson(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
