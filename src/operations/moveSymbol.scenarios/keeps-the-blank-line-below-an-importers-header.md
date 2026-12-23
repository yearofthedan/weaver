# keeps the blank line below an importer's header

Merging the import of the source into the import of the destination leaves the first of them in place, and the header above it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;
```

```ts src/b.ts
export default 2;

export const kept = 2;
```

```ts src/main.ts
// Licence

import { moved } from "./a";
import fallback, { kept } from "./b";

export const total = moved + kept + fallback;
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
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
```

```ts src/b.ts
export default 2;

export const kept = 2;

export const moved = 1;
```

```ts src/main.ts
// Licence

import fallback, { moved, kept } from "./b";

export const total = moved + kept + fallback;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
