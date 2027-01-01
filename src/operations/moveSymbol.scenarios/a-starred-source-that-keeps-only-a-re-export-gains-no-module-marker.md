# a starred source that keeps only a re-export gains no module marker

The declaration leaves and the source keeps a re-export of another file, so the file is still a module and `export {};` is not appended below it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export * from "./c";
```

```ts src/c.ts
export const kept = 2;
```

```ts src/index.ts
export * from "./a";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts",
    "src/index.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export * from "./c";
```

```ts src/b.ts
export const moved = 1;
```

```ts src/c.ts
export const kept = 2;
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
