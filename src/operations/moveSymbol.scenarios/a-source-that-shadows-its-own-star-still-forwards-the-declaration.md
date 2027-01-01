# a source that shadows its own star still forwards the moved declaration

`src/a.ts` stars `src/c.ts` and declares its own `moved`, which shadows the star. Moving `moved` out leaves `src/a.ts` re-exporting `c`'s `moved`, so `src/index.ts` — which resolved to the declaration before the move — gains a re-export of it from the destination.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export * from "./c";

export const moved = "a";
```

```ts src/c.ts
export const moved = "c";
```

```ts src/index.ts
export * from "./a";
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
  "filesModified": ["src/a.ts", "src/b.ts", "src/index.ts"],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export * from "./c";
```

```ts src/b.ts
export const moved = "a";
```

```ts src/c.ts
export const moved = "c";
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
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
