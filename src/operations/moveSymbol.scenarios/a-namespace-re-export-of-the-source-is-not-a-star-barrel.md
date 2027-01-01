# a namespace re-export of the source is not a star barrel

Known wrong, pinned as it behaves today. `src/index.ts` re-exports the source as a namespace, so it never offered `moved` as a name of its own and the move adds no line. `src/main.ts` reaches the symbol as `ns.moved`, which stops resolving — the barrel is not touched, so the response reports no type error. Tracked in `docs/handoff.md`.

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

```ts src/index.ts
export * as ns from "./a";
```

```ts src/main.ts
import * as lib from "./index";

export const total = lib.ns.moved;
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
    "src/b.ts"
  ],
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
export const moved = 1;
```

```ts src/index.ts
export * as ns from "./a";
```

```ts src/main.ts
import * as lib from "./index";

export const total = lib.ns.moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
