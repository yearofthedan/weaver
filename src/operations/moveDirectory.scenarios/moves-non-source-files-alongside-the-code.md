# moves non-source files alongside the code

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

```json src/utils/config.json
{"key": "value"}
```

```css src/utils/styles.css
.foo { color: red; }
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
    "src/lib/config.json",
    "src/lib/nested/c.ts",
    "src/lib/styles.css"
  ],
  "filesModified": [
    "src/app.ts",
    "src/lib/a.ts",
    "src/lib/b.ts",
    "src/lib/config.json",
    "src/lib/nested/c.ts",
    "src/lib/styles.css"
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

```json src/lib/config.json
{"key": "value"}
```

```ts src/lib/nested/c.ts
export function fnC(): string {
  return "c";
}
```

```css src/lib/styles.css
.foo { color: red; }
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
