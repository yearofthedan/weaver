# writes js paths into a nodenext project

`src/a.ts` has no import to copy a path style from, so its new import ends in `.js`, which Node resolves for CommonJS and ES modules alike. `src/index.ts` re-exports with `.js` and keeps it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const first = 1;

export const second = first + 1;
```

```ts src/index.ts
export { first } from "./a.js";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "first", "destFile": "src/b.ts"}'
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
  "symbolName": "first",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import { first } from "./b.js";

export const second = first + 1;
```

```ts src/b.ts
export const first = 1;
```

```ts src/index.ts
export { first } from "./b.js";
```

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.ts"]
}
```
