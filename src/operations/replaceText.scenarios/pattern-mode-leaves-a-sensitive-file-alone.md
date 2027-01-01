# pattern mode leaves a sensitive file alone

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
greetUser=secret
```

## When

```sh
weaver replace-text '{"pattern": "greetUser", "replacement": "welcomeUser"}'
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

```env .env
greetUser=secret
```

```ts src/main.ts
import { welcomeUser } from "./utils";

console.log(welcomeUser("World"));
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
