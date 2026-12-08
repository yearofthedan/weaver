# imports the symbol back into a source that still uses it

`Bar` stays behind and calls `Foo`, so the source gains an import of `Foo` from its new home.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function Foo(): string {
  return "foo";
}

export function Bar(): string {
  return Foo();
}
```

```ts src/dest.ts
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Foo", "destFile": "src/dest.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/dest.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Foo",
  "sourceFile": "src/a.ts",
  "destFile": "src/dest.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import { Foo } from "./dest.js";
export function Bar(): string {
  return Foo();
}
```

```ts src/dest.ts
export function Foo(): string {
  return "foo";
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
