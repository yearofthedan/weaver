# rewrites a moved file's own import of a file outside the directory

The move goes one level deeper, so `a.ts`'s `../shared` import has to gain a `../` to keep naming the same file. The tsconfig includes only `src/app.ts`, so `a.ts` is not in the project until the move adds it from disk.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/app.ts"]
}
```

```ts src/app.ts
import { fnA } from "./utils/a";

console.log(fnA());
```

```ts src/shared.ts
export const prefix = "a";
```

```ts src/utils/a.ts
import { prefix } from "../shared";
export function fnA(): string {
  return prefix;
}
```

## When

```sh
weaver move-directory '{"oldPath": "src/utils", "newPath": "src/lib/utils"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "src/lib/utils/a.ts"
  ],
  "filesModified": [
    "src/app.ts",
    "src/lib/utils/a.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils",
  "newPath": "src/lib/utils",
  "typeErrors": "none"
}
```

```ts src/app.ts
import { fnA } from "./lib/utils/a";

console.log(fnA());
```

```ts src/lib/utils/a.ts
import { prefix } from "../../shared";
export function fnA(): string {
  return prefix;
}
```

```ts src/shared.ts
export const prefix = "a";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/app.ts"]
}
```
