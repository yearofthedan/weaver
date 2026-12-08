# a destination that imported the symbol keeps that import after receiving it

Known wrong, pinned as it behaves today. `src/helpers.ts` imported `greetUser` from `src/utils.ts`; after the move it declares `greetUser` and still imports it from the now-empty source, which the post-write check reports as TS2306. It does not become an import of the file from itself. Tracked in `docs/handoff.md`.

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
import { greetUser } from "./utils";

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
      "col": 27,
      "code": 2306,
      "message": "File 'src/utils.ts' is not a module."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false
}
```

```ts src/helpers.ts
import { greetUser } from "./utils";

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
