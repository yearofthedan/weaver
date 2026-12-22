# moves a symbol a barrel re-exports under another name

Known wrong, pinned as it behaves today. `src/index.ts` re-exports `first as one`; the split re-export drops the alias, so the barrel no longer exports the `one` that `src/main.ts` imports ([#285](https://github.com/yearofthedan/weaver/issues/285), in a re-export). The new path is also `./b.js` in a barrel that writes `./a.ts` ([#282](https://github.com/yearofthedan/weaver/issues/282)). The response still says there are no type errors, because it checks only the files the move modified.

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
export const first = 1;

export const second = 2;
```

```ts src/index.ts
export { first as one, second } from "./a.ts";
```

```ts src/main.ts
import { one } from "./index.ts";

export const total = one + 1;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "first", "destFile": "src/b.ts"}'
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
  "symbolName": "first",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const second = 2;
```

```ts src/b.ts
export const first = 1;
```

```ts src/index.ts
export { second } from "./a.ts";
export { first } from "./b.js";
```

```ts src/main.ts
import { one } from "./index.ts";

export const total = one + 1;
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
