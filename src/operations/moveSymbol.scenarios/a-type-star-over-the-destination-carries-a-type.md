# a type star over the destination carries a type

An interface is a type, so the barrel's `export type *` over the destination carries it after the move and the barrel needs no line of its own.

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

```ts src/b.ts
export const other = 2;
```

```ts src/index.ts
export * from "./a";
export type * from "./b";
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
  "filesModified": ["src/a.ts", "src/b.ts"],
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
export const other = 2;

export interface Shape {
  size: number;
}
```

```ts src/index.ts
export * from "./a";
export type * from "./b";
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
