# moves a function and repoints its importer

The importer's specifier comes back as `./helpers.js` although the importer wrote `./utils` with no extension. It type-checks, but `move-file` keeps the importer's style and `move-symbol` does not; pinned as it behaves today and queued in `docs/handoff.md`. The emptied source stays on disk as a blank file.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "greetUser", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/helpers.ts",
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": "none"
}
```

```ts src/helpers.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "./helpers.js";

console.log(greetUser("World"));
```

```ts src/utils.ts
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
