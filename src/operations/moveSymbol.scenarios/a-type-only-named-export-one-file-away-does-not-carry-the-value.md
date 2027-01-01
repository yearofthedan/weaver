# a type-only named re-export one file away does not carry the value

`src/c.ts` re-exports `moved` with `export type { … } from`, and `src/d.ts` imports it with `import type` and re-exports it. Neither carries the value, so `src/index.ts`, which stars both and the source, gains a value re-export from the destination.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = "a";

export const kept = 1;
```

```ts src/c.ts
export type { moved } from "./a";
```

```ts src/d.ts
import type { moved } from "./a";

export type { moved };
```

```ts src/index.ts
export * from "./a";
export * from "./c";
export * from "./d";
```

```ts src/main.ts
import { moved } from "./index";

export const pinned: "a" = moved;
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
    "src/c.ts",
    "src/d.ts",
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
export const kept = 1;
```

```ts src/b.ts
export const moved = "a";
```

```ts src/c.ts
export type { moved } from "./b";
```

```ts src/d.ts
import type { moved } from "./b";

export type { moved };
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
export * from "./c";
export * from "./d";
```

```ts src/main.ts
import { moved } from "./index";

export const pinned: "a" = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
