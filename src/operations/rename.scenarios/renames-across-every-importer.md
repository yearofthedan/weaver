# renames across every file that imports the symbol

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

export const sumA = add(1, 2);
```

```ts src/featureB.ts
import { add } from "./utils";

export const sumB = add(3, 4);
```

## When

```sh
weaver rename '{"file": "src/utils.ts", "line": 1, "col": 17, "newName": "sum"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/featureA.ts",
    "src/featureB.ts"
  ],
  "filesSkipped": [],
  "symbolName": "add",
  "newName": "sum",
  "locationCount": 5,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```ts src/featureA.ts
import { sum } from "./utils";

export const sumA = sum(1, 2);
```

```ts src/featureB.ts
import { sum } from "./utils";

export const sumB = sum(3, 4);
```

```ts src/utils.ts
export function sum(a: number, b: number): number {
  return a + b;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
