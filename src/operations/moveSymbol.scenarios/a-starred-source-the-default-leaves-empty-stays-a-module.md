# a source the default export leaves empty stays a module when it is starred

`src/a.ts` holds nothing but the default export that moves, and `src/index.ts` stars it. The move leaves
the source with no import and no export, so it gains `export {};`. The barrel gains no line: a star never
forwards a default, so it exported nothing of the symbol before the move either.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export default function moved() {}
```

```ts src/index.ts
export * from "./a";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "default", "destFile": "src/b.ts"}'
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
  "symbolName": "default",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export {};
```

```ts src/b.ts
export default function moved() {}
```

```ts src/index.ts
export * from "./a";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
