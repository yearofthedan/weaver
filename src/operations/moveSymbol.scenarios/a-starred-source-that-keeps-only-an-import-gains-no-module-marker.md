# a starred source that keeps only an import gains no module marker

The declaration leaves and the source keeps an import of it for the helper that still calls it, so the file is a module and `export {};` is not appended above the helper.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

const user = () => moved;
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
import { moved } from "./b";

const user = () => moved;
```

```ts src/b.ts
export const moved = 1;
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
