# a types-only namespace is forwarded through a star barrel as a type

A namespace holding only types has no value meaning, so the line a star barrel gains is an `export type`, which `isolatedModules` accepts.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "isolatedModules": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export namespace Moved {
  export interface X {
    x: number;
  }
}

export const kept = 1;
```

```ts src/index.ts
export * from "./a";
```

```ts src/main.ts
import { Moved } from "./index";

export const shape: Moved.X = { x: 1 };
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
    "src/b.ts",
    "src/index.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 1;
```

```ts src/b.ts
export namespace Moved {
  export interface X {
    x: number;
  }
}
```

```ts src/index.ts
export * from "./a";
export type { Moved } from "./b";
```

```ts src/main.ts
import { Moved } from "./index";

export const shape: Moved.X = { x: 1 };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "isolatedModules": true },
  "include": ["src/**/*.ts"]
}
```
