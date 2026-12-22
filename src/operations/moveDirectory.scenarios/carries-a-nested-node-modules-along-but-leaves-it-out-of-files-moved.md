# carries a nested node_modules along but leaves it out of filesMoved

The directory moves with one rename, so `node_modules` inside it goes too. The walk that lists `filesMoved` skips `node_modules`, so the response does not name `dep.ts`.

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

```ts src/utils/node_modules/dep.ts
export const x = 1;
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
    "src/lib/b.ts",
    "src/lib/nested/c.ts"
  ],
  "filesModified": [
    "src/app.ts",
    "src/lib/a.ts",
    "src/lib/b.ts",
    "src/lib/nested/c.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils",
  "newPath": "src/lib",
  "typeErrors": "none"
}
```

```ts src/app.ts
import { fnA } from "./lib/a";
import { fnB } from "./lib/b";

console.log(fnA(), fnB());
```

```ts src/lib/a.ts
export function fnA(): string {
  return "a";
}
```

```ts src/lib/b.ts
import { fnA } from "./a";
export function fnB(): string {
  return `${fnA()}b`;
}
```

```ts src/lib/nested/c.ts
export function fnC(): string {
  return "c";
}
```

```ts src/lib/node_modules/dep.ts
export const x = 1;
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
