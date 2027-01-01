# a star barrel that also renames the symbol still gains a line

`src/index.ts` stars the source and also re-exports `moved` as `other`. Repointing the named re-export keeps only `other`, so the barrel needs a line for `moved` as well.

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
export { moved as other } from "./a";
```

```ts src/main.ts
import { moved, other } from "./index";

export const total = moved + other;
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
export { moved as other } from "./b";
```

```ts src/main.ts
import { moved, other } from "./index";

export const total = moved + other;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
