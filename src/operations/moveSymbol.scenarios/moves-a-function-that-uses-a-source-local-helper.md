# moves a function that uses a source-local helper

`double` is not exported and stays in `src/a.ts`, where `increaseTwofold` also uses it, so the move exports it and `src/b.ts` imports it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function double(n: number): number {
  return n * 2;
}

export function quadruple(n: number): number {
  return double(double(n));
}

export function increaseTwofold(n: number): number {
  return double(n);
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "quadruple", "destFile": "src/b.ts"}'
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
  "symbolName": "quadruple",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export function double(n: number): number {
  return n * 2;
}

export function increaseTwofold(n: number): number {
  return double(n);
}
```

```ts src/b.ts
import { double } from "./a";

export function quadruple(n: number): number {
  return double(double(n));
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
