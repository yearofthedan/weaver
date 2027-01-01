# a type star barrel forwards the type

`src/index.ts` re-exports only the type meaning of the source with `export type *`, so the line added for the moved interface is a type re-export too.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export interface Shape {
  size: number;
}

export const kept = 1;
```

```ts src/index.ts
export type * from "./a";
```

```ts src/main.ts
import type { Shape } from "./index";

export const shape: Shape = { size: 1 };
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Shape", "destFile": "src/b.ts"}'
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
  "symbolName": "Shape",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 1;
```

```ts src/b.ts
export interface Shape {
  size: number;
}
```

```ts src/index.ts
export type * from "./a";
export type { Shape } from "./b";
```

```ts src/main.ts
import type { Shape } from "./index";

export const shape: Shape = { size: 1 };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
