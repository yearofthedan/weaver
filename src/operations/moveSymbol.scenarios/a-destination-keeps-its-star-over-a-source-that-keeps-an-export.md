# a destination keeps its star over a source that keeps an export

The destination re-exports the source, so the move needs `force` to place the declaration beside it. The source keeps an export, so it stays a module and the destination's star stays valid with no change.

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

```ts src/b.ts
export * from "./a";
```

```ts src/main.ts
import { moved } from "./b";

export const total = moved;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts", "force": true}'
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
export const kept = 2;
```

```ts src/b.ts
export * from "./a";

export const moved = 1;
```

```ts src/main.ts
import { moved } from "./b";

export const total = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
