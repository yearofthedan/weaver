# a type star over the destination does not cover a value star

`src/index.ts` stars the destination with `export type *`, which carries only the type meaning of the arriving symbol. Its value star over the source still needs a value re-export.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;
```

```ts src/b.ts
export const other = 2;
```

```ts src/index.ts
export * from "./a";
export type * from "./b";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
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
export {};
```

```ts src/b.ts
export const other = 2;

export const moved = 1;
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
export type * from "./b";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
