# a destination importing the same name from another module keeps that import and clashes

Known wrong, pinned as it behaves today. `src/helpers.ts` imports a different `greetUser` from `src/legacy.ts`. That import does not resolve to the source, so the move keeps it and appends the moved declaration beside it, and the two clash (TS2440). A destination that declares the name is refused with `SYMBOL_EXISTS`; one that imports it is not. Tracked in `docs/handoff.md`.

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

```ts src/legacy.ts
export function greetUser(name: string): string {
  return `Hi, ${name}`;
}
```

```ts src/helpers.ts
import { greetUser } from "./legacy";

export function helper(): void {
  greetUser("x");
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "greetUser", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/utils.ts",
    "src/helpers.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": [
    {
      "file": "src/helpers.ts",
      "line": 1,
      "col": 10,
      "code": 2440,
      "message": "Import declaration conflicts with local declaration of 'greetUser'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/helpers.ts
import { greetUser } from "./legacy";

export function helper(): void {
  greetUser("x");
}

export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/legacy.ts
export function greetUser(name: string): string {
  return `Hi, ${name}`;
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
