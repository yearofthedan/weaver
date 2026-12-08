# moves an exported const and repoints its importer

A `const` is a declarator inside a variable statement, so the whole statement moves.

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

export const VERSION = "1.0.0";
```

```ts src/consumer.ts
import { VERSION } from "./utils";

export const v = VERSION;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "VERSION", "destFile": "src/constants.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/constants.ts",
    "src/consumer.ts"
  ],
  "filesSkipped": [],
  "symbolName": "VERSION",
  "sourceFile": "src/utils.ts",
  "destFile": "src/constants.ts",
  "typeErrors": "none"
}
```

```ts src/constants.ts
export const VERSION = "1.0.0";
```

```ts src/consumer.ts
import { VERSION } from "./constants.js";

export const v = VERSION;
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
