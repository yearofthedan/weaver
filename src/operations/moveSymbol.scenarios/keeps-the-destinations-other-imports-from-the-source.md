# keeps the destination's other imports from the source

`src/helpers.ts` imports `greetUser` and `farewellUser` from `src/utils.ts`. Only `greetUser` moves, so only its specifier is removed from that import.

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

export function farewellUser(name: string): string {
  return `Bye, ${name}`;
}
```

```ts src/helpers.ts
import { farewellUser, greetUser } from "./utils";

export function helper(): void {
  greetUser("x");
  farewellUser("x");
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "greetUser", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/helpers.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": "none"
}
```

```ts src/helpers.ts
import { farewellUser } from "./utils";

export function helper(): void {
  greetUser("x");
  farewellUser("x");
}

export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/utils.ts
export function farewellUser(name: string): string {
  return `Bye, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
