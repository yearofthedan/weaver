# un-exports when a namespace import never reaches the symbol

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
import * as a from "./a";

const value = a.bar();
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
