# a JavaScript barrel still gains a value line

A value re-export is valid JavaScript, so `src/index.js` gains `export { moved } from "./b.js"` and its importer keeps working. Only a line that would be type-only is left out of a JavaScript barrel.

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

```js src/index.js
export * from "./a.js";
```

```ts src/main.ts
import { moved } from "./index.js";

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
  "filesModified": ["src/a.ts", "src/b.ts", "src/index.js"],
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

```js src/index.js
export * from "./a.js";
export { moved } from "./b.js";
```

```ts src/main.ts
import { moved } from "./index.js";

export const pinned: "a" = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
