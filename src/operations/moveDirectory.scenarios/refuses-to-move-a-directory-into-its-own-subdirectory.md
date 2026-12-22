# refuses to move a directory into its own subdirectory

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
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/utils/subdir"}'
```

## Then

```json
{
  "status": "error",
  "error": "MOVE_INTO_SELF",
  "message": "Cannot move a directory into itself: src/utils/subdir"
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

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
