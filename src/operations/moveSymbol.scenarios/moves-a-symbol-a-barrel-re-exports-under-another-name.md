# moves a symbol a barrel re-exports under another name

`src/index.ts` re-exports `first as one`; the split re-export keeps the alias `src/main.ts` imports, and the `.ts` ending of the path it came from.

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
export { first as one } from "./b.ts";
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
