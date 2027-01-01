# a star cycle between the source and its barrel keeps the value

`src/a.ts` stars `src/index.ts` while `src/index.ts` stars `src/a.ts`. The search for what the barrel still exports walks the cycle once, so the barrel gains the re-export from the destination. The case pins that guard rather than a changed path: it passes against the search as it was, and removing the guard makes the move itself fail, leaving `src/a.ts` unchanged with no `src/b.ts`.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export * from "./index";

export const moved = "a";
```

```ts src/index.ts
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
  "filesModified": ["src/a.ts", "src/b.ts", "src/index.ts"],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export * from "./index";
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

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
