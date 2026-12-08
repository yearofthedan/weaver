# leaves an out-of-include importer of a different symbol alone

`tests/consumer.ts` imports `mul` from the same source; only `add` moves.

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

export function mul(a: number, b: number): number {
  return a * b;
}
```

```ts tests/consumer.ts
import { mul } from "../src/utils";

console.log(mul(3, 4));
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
    "src/helpers.ts"
  ],
  "filesSkipped": [],
  "symbolName": "add",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": "none"
}
```

```ts src/helpers.ts
export function add(a: number, b: number): number {
  return a + b;
}
```

```ts src/utils.ts
export function mul(a: number, b: number): number {
  return a * b;
}
```

```ts tests/consumer.ts
import { mul } from "../src/utils";

console.log(mul(3, 4));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
