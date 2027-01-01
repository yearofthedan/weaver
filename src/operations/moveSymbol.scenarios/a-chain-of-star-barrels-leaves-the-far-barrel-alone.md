# a chain of star barrels leaves the far barrel alone

`src/index.ts` stars `src/mid.ts`, which stars the source. Only the barrel that stars the source directly gains a line; `mid` keeps exporting `moved` from the destination, so `index` and its importer need no change.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export const kept = 2;
```

```ts src/mid.ts
export * from "./a";
```

```ts src/index.ts
export * from "./mid";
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
    "src/mid.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 2;
```

```ts src/b.ts
export const moved = 1;
```

```ts src/mid.ts
export * from "./a";
export { moved } from "./b";
```

```ts src/index.ts
export * from "./mid";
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
