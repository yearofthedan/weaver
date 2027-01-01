# a destination importing another symbol under the moved symbol's name keeps the import

`src/index.ts` re-exports `other` from `src/a.ts` under the name `moved`, and `src/b.ts` imports that name as `limit`. The specifier resolves to `other`, not to the declaration being moved, so the import stays; dropping it would make `getLimit` read the declaration arriving in the destination.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export const other = 2;
```

```ts src/index.ts
export { other as moved } from "./a";
```

```ts src/b.ts
import { moved as limit } from "./index";

export function getLimit() {
  return limit;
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
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const other = 2;
```

```ts src/index.ts
export { other as moved } from "./a";
```

```ts src/b.ts
import { moved as limit } from "./index";

export function getLimit() {
  return limit;
}

export const moved = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
