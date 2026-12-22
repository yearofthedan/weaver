# a later move sees the directory an earlier move left

The daemon keeps one compiler across calls, so the second move has to find `src/lib/nested`, which exists only because the first move put it there.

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
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/lib"}'
```

```sh
weaver move-directory '{"oldPath": "src/lib/nested", "newPath": "src/lib/sub"}'
```

## Then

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

```ts src/lib/sub/c.ts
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
