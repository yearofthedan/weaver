# keeps the .js extension when rewriting the moved file's own import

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

```ts tests/js-ext.test.ts
import { greetUser } from "../src/utils.js";
```

## When

```sh
weaver move-file '{"oldPath": "tests/js-ext.test.ts", "newPath": "tests/unit/js-ext.test.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "tests/js-ext.test.ts",
    "tests/unit/js-ext.test.ts"
  ],
  "filesSkipped": [],
  "oldPath": "tests/js-ext.test.ts",
  "newPath": "tests/unit/js-ext.test.ts",
  "typeErrors": "none"
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/unit/js-ext.test.ts
import { greetUser } from "../../src/utils.js";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
