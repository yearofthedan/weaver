# moves a symbol an importer aliases

Known wrong, pinned as it behaves today. `src/b.ts` imports `name as container`; the repointed import drops the alias, so its use of `container` is undefined ([#285](https://github.com/yearofthedan/weaver/issues/285)). The new imports also say `.js` in a project that imports `.ts` ([#282](https://github.com/yearofthedan/weaver/issues/282)) and use double quotes among single ones ([#287](https://github.com/yearofthedan/weaver/issues/287)).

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

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/a.ts",
    "src/names.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "name",
  "sourceFile": "src/a.ts",
  "destFile": "src/names.ts",
  "typeErrors": [
    {
      "file": "src/b.ts",
      "line": 4,
      "col": 38,
      "code": 2304,
      "message": "Cannot find name 'container'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false
}
```

```ts src/a.ts
import { name } from "./names.js";
export const other = 1;

export type Shape = { size: number };

export type Box = { shape: Shape };

export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { type Box } from './a.ts';
import { name } from "./names.js";

export const show = (box: Box) => `${container} ${box.shape.size}`;
```

```ts src/names.ts
export const name = 'harness-gateway';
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
