# moves a symbol an importer aliases

`src/b.ts` imports `name as container`, and the repointed import keeps the alias its body uses. The new imports end in `.ts` and use single quotes, as the project's own code does.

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
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/names.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "name",
  "sourceFile": "src/a.ts",
  "destFile": "src/names.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import { name } from './names.ts';

export const other = 1;

export type Shape = { size: number };

export type Box = { shape: Shape };

export const use = (box: Box): string => `${name} ${box.shape.size}`;
```

```ts src/b.ts
import { type Box } from './a.ts';
import { name as container } from './names.ts';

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
