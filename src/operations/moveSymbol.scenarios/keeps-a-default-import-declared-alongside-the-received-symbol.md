# keeps a default import declared alongside the received symbol

`src/helpers.ts` imports the source's default export and `greetUser` in one declaration. `greetUser` is removed from it and the default import stays.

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

export default "utils";
```

```ts src/helpers.ts
import label, { greetUser } from "./utils";

export function helper(): string {
  return greetUser(label);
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
import label from "./utils";

export function helper(): string {
  return greetUser(label);
}

export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/utils.ts
export default "utils";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
