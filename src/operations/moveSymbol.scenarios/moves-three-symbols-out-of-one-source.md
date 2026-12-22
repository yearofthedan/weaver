# moves three symbols out of one source

Known wrong, pinned as it behaves today. `src/a.ts` keeps an import of `Shape` that nothing uses once `Box` has gone ([#286](https://github.com/yearofthedan/weaver/issues/286)). It also ends with two imports of one module and without the blank lines around the moved declarations ([#287](https://github.com/yearofthedan/weaver/issues/287)), and `src/types.ts` imports from itself ([#284](https://github.com/yearofthedan/weaver/issues/284)). `src/b.ts` loses its `container` alias ([#285](https://github.com/yearofthedan/weaver/issues/285)). The new imports use `.js` paths in a project that imports `.ts` ([#282](https://github.com/yearofthedan/weaver/issues/282)) and import types as values ([#283](https://github.com/yearofthedan/weaver/issues/283)).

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
import { Box } from "./types.js";
import { Shape } from "./types.js";
import { name } from "./names.js";
export const other = 1;
export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { type Box } from './types.js';
import { name } from "./names.js";

export const show = (box: Box) => `${container} ${box.shape.size}`;
```

```ts src/names.ts
export const name = 'harness-gateway';
```

```ts src/types.ts
import { Shape } from "./types.js";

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
