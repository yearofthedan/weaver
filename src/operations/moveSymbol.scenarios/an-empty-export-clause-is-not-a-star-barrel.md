# an empty export clause is not a star barrel

`src/index.ts` re-exports nothing from the source with `export {} from "./a"` before starring it. The empty clause carries no symbol, so only the star gains a line.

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
export {} from "./a";
export * from "./a";
```

```ts src/main.ts
import { moved, kept } from "./index";

export const total = moved + kept;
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
export {} from "./a";
export * from "./a";
export { moved } from "./b";
```

```ts src/main.ts
import { moved, kept } from "./index";

export const total = moved + kept;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
