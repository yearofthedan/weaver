# leaves a file header behind and takes the declaration's own comment

The licence comment belongs to `src/a.ts` and the JSDoc to `first`: a blank line separates them. `src/a.ts` still uses `first`, so its new import goes below the header. The destination keeps its own opening comment.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
// Licence: MIT

/** The first one. */
export const first = 1; // for now

export const second = first + 1;
```

```ts src/b.ts
// Numbers
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "first", "destFile": "src/b.ts"}'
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
  "symbolName": "first",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
// Licence: MIT

import { first } from "./b";

export const second = first + 1;
```

```ts src/b.ts
// Numbers

/** The first one. */
export const first = 1; // for now
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
