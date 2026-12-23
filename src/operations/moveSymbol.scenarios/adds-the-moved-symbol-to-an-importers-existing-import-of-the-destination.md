# adds the moved symbol to an importer's existing import of the destination

`src/before.ts` and `src/after.ts` already import `kept` from `src/b.ts`, one above its import of the source and one below. Each ends with one import of the destination, in its own quotes. `src/types.ts` imports only a type from `src/b.ts`, with `import type`, so its import of `moved` stays a separate line.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export type Moved = typeof moved;
```

```ts src/b.ts
export const kept = 2;

export type Kept = number;
```

```ts src/after.ts
import { moved } from './a';
import { kept } from './b';

export const total = moved + kept;
```

```ts src/before.ts
import { kept } from "./b";
import { moved as extra } from "./a";

export const total = extra + kept;
```

```ts src/types.ts
import type { Kept } from "./b";
import { moved } from "./a";

export const typed: Kept = moved;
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
    "src/after.ts",
    "src/before.ts",
    "src/types.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import type { moved } from "./b";

export type Moved = typeof moved;
```

```ts src/after.ts
import { moved, kept } from './b';

export const total = moved + kept;
```

```ts src/b.ts
export const kept = 2;

export type Kept = number;

export const moved = 1;
```

```ts src/before.ts
import { kept, moved as extra } from "./b";

export const total = extra + kept;
```

```ts src/types.ts
import type { Kept } from "./b";
import { moved } from "./b";

export const typed: Kept = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
