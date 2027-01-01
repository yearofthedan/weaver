# a type star one file away does not carry the value

`src/index.ts` stars `src/mid.ts`, which type-stars the destination. The type star carries only the type, so the barrel that stars the source directly gains a value re-export and its importer keeps working.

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

```ts src/mid.ts
export type * from "./b";
```

```ts src/index.ts
export * from "./mid";
export * from "./a";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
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
export * from "./mid";
export * from "./a";
export { moved } from "./b";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
```

```ts src/mid.ts
export type * from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
