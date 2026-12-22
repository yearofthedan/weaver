# moves three symbols out of one source

`src/a.ts` ends with one import per module it still uses: its import of `Shape` goes once `Box`, the last user of it, has moved. `src/types.ts` declares `Shape` itself, so receiving `Box` adds no import of it.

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
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "name", "destFile": "src/names.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Shape", "destFile": "src/types.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Box", "destFile": "src/types.ts"}'
```

## Then

```ts src/a.ts
import { name } from './names.ts';
import type { Box } from './types.ts';

export const other = 1;

export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { type Box } from './types.ts';
import { name as container } from './names.ts';

export const show = (box: Box) => `${container} ${box.shape.size}`;
```

```ts src/names.ts
export const name = 'harness-gateway';
```

```ts src/types.ts
export type Shape = { size: number };

export type Box = { shape: Shape };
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
