# moves a symbol used through a namespace import

Known wrong, pinned as it behaves today. `src/main.ts` calls `A.greet()` through `import * as A`, and the move leaves it calling a function `./a` no longer exports. The response still says there are no type errors, because it checks only the files the move modified.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function greet(): string {
  return "hello";
}

export function part(): string {
  return "goodbye";
}
```

```ts src/main.ts
import * as A from "./a";

export const words = [A.greet(), A.part()];
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "greet", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greet",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export function part(): string {
  return "goodbye";
}
```

```ts src/b.ts
export function greet(): string {
  return "hello";
}
```

```ts src/main.ts
import * as A from "./a";

export const words = [A.greet(), A.part()];
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
