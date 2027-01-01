# a glob limits the files it writes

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
weaver replace-text '{"pattern": "greetUser", "replacement": "welcomeUser", "glob": "**/utils.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 1,
  "typeErrors": "none"
}
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

```ts src/utils.ts
export function welcomeUser(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
