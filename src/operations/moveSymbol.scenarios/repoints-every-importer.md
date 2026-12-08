# repoints every importer

Two files import the moved symbol.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function add(a: number, b: number): number {
  return a + b;
}
```

```ts src/featureA.ts
import { add } from "./utils";

export const a = add(1, 2);
```

```ts src/featureB.ts
import { add } from "./utils";

export const b = add(3, 4);
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "add", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/helpers.ts",
    "src/featureA.ts",
    "src/featureB.ts"
  ],
  "filesSkipped": [],
  "symbolName": "add",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": "none"
}
```

```ts src/featureA.ts
import { add } from "./helpers.js";

export const a = add(1, 2);
```

```ts src/featureB.ts
import { add } from "./helpers.js";

export const b = add(3, 4);
```

```ts src/helpers.ts
export function add(a: number, b: number): number {
  return a + b;
}
```

```ts src/utils.ts
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
