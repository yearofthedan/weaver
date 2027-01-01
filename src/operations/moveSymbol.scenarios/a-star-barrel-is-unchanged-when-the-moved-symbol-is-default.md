# a star barrel is unchanged when the moved symbol is the default export

`src/index.ts` stars `src/a.ts`, whose default export is what moves. A star never forwards a default, so
the barrel never offered the symbol and gains no line.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export default function moved() {}

export const stays = 2;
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
export const stays = 2;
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
