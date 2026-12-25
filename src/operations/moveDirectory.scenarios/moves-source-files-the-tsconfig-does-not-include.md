# moves source files the tsconfig does not include

The tsconfig includes only `src/app.ts`, so the files in `src/utils` reach the project only because the move adds them from disk.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/app.ts"]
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
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/lib"}'
```

## Then

```json
{
  "status": "warn",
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
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/lib/nested/c.ts"
  ]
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

```ts src/unrelated.ts
export function unrelated(): string {
  return "unrelated";
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/app.ts"]
}
```
