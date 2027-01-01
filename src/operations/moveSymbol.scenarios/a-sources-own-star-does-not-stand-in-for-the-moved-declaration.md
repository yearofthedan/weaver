# a source's own star does not stand in for the moved declaration

Moving `moved` out leaves `src/a.ts` re-exporting `c`'s `moved`, which `src/index.ts` would then export in place of the moved one. `src/index.ts` gains a re-export from the destination, so its importers still get `"a"`.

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
