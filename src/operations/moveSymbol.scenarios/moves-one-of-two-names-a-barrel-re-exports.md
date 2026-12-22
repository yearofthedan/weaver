# moves one of two names a barrel re-exports

`src/index.ts` re-exports both names from the source, so the re-export splits: `second` stays on `./a` and `first` comes from the destination. `src/main.ts` imports through the barrel and is left alone. Known wrong, pinned as it behaves today: the new path is `./b.js`, although the barrel writes `./a` with no extension ([#282](https://github.com/yearofthedan/weaver/issues/282)).

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const first = 1;

export const second = 2;
```

```ts src/index.ts
export { first, second } from "./a";
```

```ts src/main.ts
import { first, second } from "./index";

export const total = first + second;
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
export { second } from "./a";
export { first } from "./b.js";
```

```ts src/main.ts
import { first, second } from "./index";

export const total = first + second;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
