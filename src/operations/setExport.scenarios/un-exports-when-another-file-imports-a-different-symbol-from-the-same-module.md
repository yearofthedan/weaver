# un-exports when another file imports a different symbol from the same module

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function foo() {
  return 1;
}
export function bar() {
  return 2;
}
```

```ts src/b.ts
import { bar } from "./a";

const value = bar();
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "success",
  "typeErrors": "none",
  "filesModified": ["src/a.ts"],
  "filesSkipped": [],
  "symbolName": "foo"
}
```

```ts src/a.ts
function foo() {
  return 1;
}
export function bar() {
  return 2;
}
```

Unchanged: tsconfig.json, src/b.ts
