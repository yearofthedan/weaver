# two star barrels each gain their own line

`src/index.ts` and `src/other.ts` both re-export the source. Each gains the re-export from the destination in its own file: the stars of one barrel are not consulted for the other.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = "a";
```

```ts src/index.ts
export * from "./a";
```

```ts src/other.ts
export * from "./a";
```

```ts src/main.ts
import { moved } from "./index";

export const pinned: "a" = moved;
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
    "src/index.ts",
    "src/other.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export {};
```

```ts src/b.ts
export const moved = "a";
```

```ts src/index.ts
export * from "./a";
export { moved } from "./b";
```

```ts src/main.ts
import { moved } from "./index";

export const pinned: "a" = moved;
```

```ts src/other.ts
export * from "./a";
export { moved } from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
