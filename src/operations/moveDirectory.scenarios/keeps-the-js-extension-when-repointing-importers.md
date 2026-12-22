# keeps the .js extension when repointing importers

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "nodenext", "moduleResolution": "nodenext" },
  "include": ["src/**/*.ts"]
}
```

```ts src/app.ts
import { fnA } from "./utils/a.js";
import { fnB } from "./utils/b.js";

console.log(fnA(), fnB());
```

```ts src/unrelated.ts
export const unrelated = true;
```

```ts src/utils/a.ts
export function fnA(): string {
  return "a";
}
```

```ts src/utils/b.ts
import { fnA } from "./a.js";
export function fnB(): string {
  return `${fnA()}b`;
}
```

## When

```sh
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/lib"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "src/lib/a.ts",
    "src/lib/b.ts"
  ],
  "filesModified": [
    "src/app.ts",
    "src/lib/a.ts",
    "src/lib/b.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils",
  "newPath": "src/lib",
  "typeErrors": "none"
}
```

```ts src/app.ts
import { fnA } from "./lib/a.js";
import { fnB } from "./lib/b.js";

console.log(fnA(), fnB());
```

```ts src/lib/a.ts
export function fnA(): string {
  return "a";
}
```

```ts src/lib/b.ts
import { fnA } from "./a.js";
export function fnB(): string {
  return `${fnA()}b`;
}
```

```ts src/unrelated.ts
export const unrelated = true;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "nodenext", "moduleResolution": "nodenext" },
  "include": ["src/**/*.ts"]
}
```
