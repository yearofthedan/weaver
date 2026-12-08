# refuses a destination that already declares the name, leaving the workspace alone

The destination's `Foo` is not exported, which still counts as a clash.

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
weaver move-symbol '{"sourceFile": "src/source.ts", "symbolName": "Foo", "destFile": "src/dest.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_EXISTS",
  "message": "Symbol 'Foo' already exists as a non-exported declaration in src/dest.ts. Pass force: true to replace it."
}
```

```ts src/dest.ts
function Foo(): string {
  return "old";
}

export function other(): void {}
```

```ts src/source.ts
export function Foo(): string {
  return "new";
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
