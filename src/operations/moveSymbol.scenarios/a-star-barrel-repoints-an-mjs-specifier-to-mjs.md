# a star barrel repoints an mjs specifier to mjs

`src/index.mts` re-exports with the `.mjs` ending Node resolves, so the line it gains names the destination `.mjs` too.

## Given

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.mts"]
}
```

```ts src/a.mts
export const first = 1;

export const second = 2;
```

```ts src/index.mts
export * from "./a.mjs";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.mts", "symbolName": "first", "destFile": "src/b.mts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.mts",
    "src/b.mts",
    "src/index.mts"
  ],
  "filesSkipped": [],
  "symbolName": "first",
  "sourceFile": "src/a.mts",
  "destFile": "src/b.mts",
  "typeErrors": "none"
}
```

```ts src/a.mts
export const second = 2;
```

```ts src/b.mts
export const first = 1;
```

```ts src/index.mts
export * from "./a.mjs";
export { first } from "./b.mjs";
```

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.mts"]
}
```
