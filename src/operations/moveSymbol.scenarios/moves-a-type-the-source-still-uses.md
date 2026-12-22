# moves a type the source still uses

Known wrong, pinned as it behaves today. `Box` stays in `src/a.ts` and refers to `Shape`, so `src/a.ts` imports it back, but as a value ([#283](https://github.com/yearofthedan/weaver/issues/283)) and from a `.js` path the project does not use ([#282](https://github.com/yearofthedan/weaver/issues/282)). Both fail when Node runs the `.ts` files directly, though the type check is clean. The new import also uses double quotes among single ones, and the blank line before `Box` is gone ([#287](https://github.com/yearofthedan/weaver/issues/287)).

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "target": "esnext",
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true
  },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const name = 'harness-gateway';
export const other = 1;

export type Shape = { size: number };

export type Box = { shape: Shape };

export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { name as container, type Box } from './a.ts';

export const show = (box: Box) => `${container} ${box.shape.size}`;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Shape", "destFile": "src/types.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/types.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Shape",
  "sourceFile": "src/a.ts",
  "destFile": "src/types.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import { Shape } from "./types.js";
export const name = 'harness-gateway';
export const other = 1;
export type Box = { shape: Shape };

export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { name as container, type Box } from './a.ts';

export const show = (box: Box) => `${container} ${box.shape.size}`;
```

```ts src/types.ts
export type Shape = { size: number };
```

```json tsconfig.json
{
  "compilerOptions": {
    "target": "esnext",
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true
  },
  "include": ["src/**/*.ts"]
}
```
