# leaves the destination's namespace and side-effect imports alone

`src/helpers.ts` also imports the source as a namespace, and has a side-effect import that resolves to no file (the tsconfig allows that). Neither names `greetUser`, so the move leaves both unchanged.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "noUncheckedSideEffectImports": false },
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
import "./polyfill";
import * as utils from "./utils";
import { greetUser } from "./utils";

export function helper(): void {
  greetUser("x");
  utils.farewellUser("x");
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
import "./polyfill";
import * as utils from "./utils";

export function helper(): void {
  greetUser("x");
  utils.farewellUser("x");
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
  "compilerOptions": { "strict": true, "noUncheckedSideEffectImports": false },
  "include": ["src/**/*.ts"]
}
```
