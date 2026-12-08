# renames an aliased import of the received symbol back to its name

`src/helpers.ts` imported `greetUser` as `greet`. The import goes, and its uses are renamed to `greetUser`, the name the destination now declares.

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

```ts src/helpers.ts
import { greetUser as greet } from "./utils";

export function helper(): void {
  greet("x");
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
export function helper(): void {
  greetUser("x");
}

export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/utils.ts
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
