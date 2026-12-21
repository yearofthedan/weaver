# rewrites both an importer's specifier and the moved file's own import

One move changes two files' imports in a single call — an importer's specifier and the moved file's
own — so the ledger must report the moved file at its destination, not at the source path its own
edit was written at.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/helper.ts
export function greet(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/utils.ts
import { greet } from "./helper";

export function shout(name: string): string {
  return greet(name).toUpperCase();
}
```

```ts src/main.ts
import { shout } from "./utils";

console.log(shout("World"));
```

## When

```sh
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "lib/utils.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/main.ts",
    "lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts",
  "typeErrors": "none"
}
```

```ts lib/utils.ts
import { greet } from "../src/helper";

export function shout(name: string): string {
  return greet(name).toUpperCase();
}
```

```ts src/helper.ts
export function greet(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { shout } from "../lib/utils";

console.log(shout("World"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
