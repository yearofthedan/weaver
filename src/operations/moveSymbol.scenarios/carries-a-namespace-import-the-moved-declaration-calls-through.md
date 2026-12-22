# carries a namespace import the moved declaration calls through

`half` calls `maths.divide()`, so the destination imports the namespace as a value, as the source did. `src/a.ts` keeps its own import because `ten` still uses it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/maths.ts
export function divide(a: number, b: number): number {
  return a / b;
}
```

```ts src/a.ts
import * as maths from "./maths";

export function half(n: number): number {
  return maths.divide(n, 2);
}

export const ten = maths.divide(100, 10);
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "half", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "half",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import * as maths from "./maths";

export const ten = maths.divide(100, 10);
```

```ts src/b.ts
import * as maths from "./maths";

export function half(n: number): number {
  return maths.divide(n, 2);
}
```

```ts src/maths.ts
export function divide(a: number, b: number): number {
  return a / b;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
