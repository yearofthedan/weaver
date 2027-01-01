# a destination importing through a star barrel drops the import

`src/b.ts` imports `moved` through a star barrel. The import resolves to the declaration being moved, so the move drops it; left in place, it would clash with the declaration (TS2440).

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
export * from "./a";
```

```ts src/b.ts
import { moved } from "./index";

export function use(): number {
  return moved;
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
export function use(): number {
  return moved;
}

export const moved = 1;
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
