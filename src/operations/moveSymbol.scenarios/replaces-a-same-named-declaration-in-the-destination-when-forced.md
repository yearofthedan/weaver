# replaces a same-named declaration in the destination when forced

With `force`, the destination ends with one `Foo` — the moved one.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/source.ts
export function Foo(): string {
  return "new";
}
```

```ts src/dest.ts
function Foo(): string {
  return "old";
}

export function other(): void {}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/source.ts", "symbolName": "Foo", "destFile": "src/dest.ts", "force": true}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/source.ts",
    "src/dest.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Foo",
  "sourceFile": "src/source.ts",
  "destFile": "src/dest.ts",
  "typeErrors": "none"
}
```

```ts src/dest.ts
export function other(): void {}

export function Foo(): string {
  return "new";
}
```

```ts src/source.ts
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
