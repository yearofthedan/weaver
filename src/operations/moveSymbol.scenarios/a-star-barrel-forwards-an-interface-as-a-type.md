# a star barrel forwards an interface as a type

An interface has no value meaning, so under `isolatedModules` re-exporting it with `export { Shape }` would be TS1205. The line added to the star barrel is a type re-export.

## Given

```json tsconfig.json
{
  "compilerOptions": { "isolatedModules": true, "strict": true },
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
export * from "./a";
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
export * from "./a";
export type { Shape } from "./b";
```

```ts src/main.ts
import type { Shape } from "./index";

export const shape: Shape = { size: 1 };
```

```json tsconfig.json
{
  "compilerOptions": { "isolatedModules": true, "strict": true },
  "include": ["src/**/*.ts"]
}
```
