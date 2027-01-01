# a star barrel keeps exporting the moved symbol

`src/index.ts` re-exports the source with `export *`, so it stops exporting `moved` the moment the declaration leaves. The move adds a named re-export of `moved` from the destination after the star, so `src/main.ts` can still import it.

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

```ts src/main.ts
import { moved } from "./index";
import * as lib from "./index";

export const total = moved + lib.kept;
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
import * as lib from "./index";

export const total = moved + lib.kept;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
