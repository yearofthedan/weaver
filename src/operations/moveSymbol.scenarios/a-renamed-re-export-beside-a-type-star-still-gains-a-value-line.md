# a renamed re-export beside a type star still gains a value line

`src/index.ts` re-exports `moved` under another name and type-stars the destination. The rename exports `other`, not `moved`, and the type star carries no value, so the barrel gains a value re-export of `moved` for its importer.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export const kept = 2;
```

```ts src/b.ts
export const other = 2;
```

```ts src/index.ts
export * from "./a";
export type * from "./b";
export { moved as other } from "./a";
```

```ts src/main.ts
import { moved, other } from "./index";

export const total = moved + other;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": ["src/a.ts", "src/b.ts", "src/index.ts"],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 2;
```

```ts src/b.ts
export const other = 2;

export const moved = 1;
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
export type * from "./b";
export { moved as other } from "./b";
```

```ts src/main.ts
import { moved, other } from "./index";

export const total = moved + other;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
