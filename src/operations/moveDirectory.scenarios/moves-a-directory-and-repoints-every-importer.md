# moves a directory and repoints every importer

The destination's parent does not exist yet, so the move creates it. `b.ts` imports `./a` from inside the moved directory, and that specifier still holds after the move, so it is left alone.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/app.ts
import { fnA } from "./utils/a";
import { fnB } from "./utils/b";

console.log(fnA(), fnB());
```

```ts src/unrelated.ts
export function unrelated(): string {
  return "unrelated";
}
```

```ts src/utils/a.ts
export function fnA(): string {
  return "a";
}
```

```ts src/utils/b.ts
import { fnA } from "./a";
export function fnB(): string {
  return `${fnA()}b`;
}
```

```ts src/utils/nested/c.ts
export function fnC(): string {
  return "c";
}
```

## When

```sh
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/lib/helpers"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "src/lib/helpers/a.ts",
    "src/lib/helpers/b.ts",
    "src/lib/helpers/nested/c.ts"
  ],
  "filesModified": [
    "src/app.ts",
    "src/lib/helpers/a.ts",
    "src/lib/helpers/b.ts",
    "src/lib/helpers/nested/c.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils",
  "newPath": "src/lib/helpers",
  "typeErrors": "none"
}
```

```ts src/app.ts
import { fnA } from "./lib/helpers/a";
import { fnB } from "./lib/helpers/b";

console.log(fnA(), fnB());
```

```ts src/lib/helpers/a.ts
export function fnA(): string {
  return "a";
}
```

```ts src/lib/helpers/b.ts
import { fnA } from "./a";
export function fnB(): string {
  return `${fnA()}b`;
}
```

```ts src/lib/helpers/nested/c.ts
export function fnC(): string {
  return "c";
}
```

```ts src/unrelated.ts
export function unrelated(): string {
  return "unrelated";
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
