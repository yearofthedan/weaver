# keeps the destination's type import when the moved declaration needs only the type

The source imports the namespace as a value, but the moved interface uses only its types, so the destination's `import type` stays as it is.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import * as paths from "./paths";

export interface Moved extends paths.Named {
  sep: paths.Sep;
  first: typeof paths.sep;
}

export const left = paths.sep;
```

```ts src/b.ts
import type * as paths from "./paths";

export type Kept = paths.Sep;
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;

export interface Named {
  name: string;
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Moved", "destFile": "src/b.ts"}'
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
  "symbolName": "Moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import * as paths from "./paths";

export const left = paths.sep;
```

```ts src/b.ts
import type * as paths from "./paths";

export type Kept = paths.Sep;

export interface Moved extends paths.Named {
  sep: paths.Sep;
  first: typeof paths.sep;
}
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;

export interface Named {
  name: string;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
