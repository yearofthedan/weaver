# leaves a declaration alone when a re-export carries the same name

A re-export binds the name for other modules without touching the local declaration, which
stays unexported — so asking for that is already true and nothing needs to change. The
export statement here belongs to another module's symbol, not to this declaration.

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
```

```ts src/a.ts
function foo() {
  return 1;
}

export { foo } from "./other";
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [],
  "filesSkipped": [],
  "symbolName": "foo"
}
```

```ts src/a.ts
function foo() {
  return 1;
}

export { foo } from "./other";
```

```ts src/other.ts
export function foo() {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
