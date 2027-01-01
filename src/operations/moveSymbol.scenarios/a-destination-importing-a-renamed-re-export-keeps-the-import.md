# a destination importing a renamed re-export keeps the import

`src/b.ts` imports `renamed`, which the barrel re-exports from `moved`. The specifier does not name the moved symbol, and the local binding does not clash with the declaration arriving in the destination, so the import stays.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export const kept = 2;
```

```ts src/index.ts
export { moved as renamed } from "./a";
```

```ts src/b.ts
import { renamed } from "./index";

export function use(): number {
  return renamed;
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts",
    "src/index.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 2;
```

```ts src/b.ts
import { renamed } from "./index";

export function use(): number {
  return renamed;
}

export const moved = 1;
```

```ts src/index.ts
export { moved as renamed } from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
