# refuses a name carried by a re-export that also names other symbols

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/other.ts
export function foo() {
  return 1;
}
export function bar() {
  return 2;
}
```

```ts src/a.ts
export { foo, bar } from "./other";
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "Symbol 'foo' in src/a.ts is a re-export via 'export { } from'. Only declarations in this file can have their visibility changed."
}
```

```ts src/a.ts
export { foo, bar } from "./other";
```

```ts src/other.ts
export function foo() {
  return 1;
}
export function bar() {
  return 2;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
