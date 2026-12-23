# keeps the destination's namespace import when the moved declaration brings the same one

Both files import `src/paths.ts` as `paths`, by different paths. The destination ends with one import of it, the one it had.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import * as paths from "./paths";

export function moved(): string {
  return paths.sep;
}
```

```ts src/lib/b.ts
import * as paths from "../paths.js";

export const kept = paths.sep;
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/lib/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/lib/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/lib/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
```

```ts src/lib/b.ts
import * as paths from "../paths.js";

export const kept = paths.sep;

export function moved(): string {
  return paths.sep;
}
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
