# leaves the imports inside a moved sub-project alone

`src/pkg` has its own tsconfig and the root one excludes it, so the move is computed in the sub-project. Its internal `./utils` import still holds after the move.

## Given

```json tsconfig.json
{ "compilerOptions": { "strict": true }, "include": ["src/**/*.ts"], "exclude": ["src/pkg/**"] }
```

```ts src/app.ts
import { greet } from "./pkg/index";

console.log(greet());
```

```json src/pkg/tsconfig.json
{ "compilerOptions": { "strict": true }, "include": ["./**/*.ts"] }
```

```ts src/pkg/index.ts
import { helper } from "./utils";
export function greet(): string {
  return helper();
}
```

```ts src/pkg/utils.ts
export function helper(): string {
  return "hello";
}
```

## When

```sh
weaver move-directory '{"oldPath": "src/pkg", "newPath": "src/library"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "src/library/index.ts",
    "src/library/tsconfig.json",
    "src/library/utils.ts"
  ],
  "filesModified": [
    "src/app.ts",
    "src/library/index.ts",
    "src/library/tsconfig.json",
    "src/library/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/pkg",
  "newPath": "src/library",
  "typeErrors": "none"
}
```

```ts src/app.ts
import { greet } from "./library/index";

console.log(greet());
```

```ts src/library/index.ts
import { helper } from "./utils";
export function greet(): string {
  return helper();
}
```

```json src/library/tsconfig.json
{ "compilerOptions": { "strict": true }, "include": ["./**/*.ts"] }
```

```ts src/library/utils.ts
export function helper(): string {
  return "hello";
}
```

```json tsconfig.json
{ "compilerOptions": { "strict": true }, "include": ["src/**/*.ts"], "exclude": ["src/pkg/**"] }
```
