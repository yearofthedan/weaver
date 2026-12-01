# leaves an importer of a similarly-named file alone

## Given

a second utility whose name has the moved file's name as a prefix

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

```ts src/my-utils.ts
export function myHelper() {
  return 42;
}
```

```ts src/consumer.ts
import { myHelper } from "./my-utils";
export { myHelper };
```

## When

```sh
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "lib/utils.ts"}'
```

## Then

```json
{
  "status": "success",
  "typeErrors": "none",
  "filesModified": ["lib/utils.ts"],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts"
}
```

Moved: src/utils.ts -> lib/utils.ts

Unchanged: src/consumer.ts, src/my-utils.ts
