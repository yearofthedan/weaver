# carries an import the moved declaration depends on

`Foo`'s signature names `Bar`, so the destination gets its own import of it. The source keeps its now-unused import of `Bar`; pinned as it behaves today.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/types.ts
export type Bar = { value: string };
```

```ts src/source.ts
import { Bar } from "./types";

export function Foo(b: Bar): string {
  return b.value;
}
```

```ts src/dest.ts
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/source.ts", "symbolName": "Foo", "destFile": "src/dest.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/source.ts",
    "src/dest.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Foo",
  "sourceFile": "src/source.ts",
  "destFile": "src/dest.ts",
  "typeErrors": "none"
}
```

```ts src/dest.ts
import { Bar } from "./types.js";

export function Foo(b: Bar): string {
  return b.value;
}
```

```ts src/source.ts
import { Bar } from "./types";
```

```ts src/types.ts
export type Bar = { value: string };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
