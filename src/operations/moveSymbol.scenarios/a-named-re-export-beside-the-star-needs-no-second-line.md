# a named re-export beside the star needs no second line

`src/index.ts` stars the source and re-exports `moved` by name. Repointing the named re-export is enough: the barrel still exports `moved`, so no line is added.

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
export { moved } from "./a";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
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
export const moved = 1;
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
