# rewrites the moved file's own relative import to keep pointing at the same target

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

```ts tests/utils.test.ts
import { greetUser } from "../src/utils";

console.log(greetUser("Test"));
```

## When

```sh
weaver move-file '{"oldPath": "tests/utils.test.ts", "newPath": "tests/unit/utils.test.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "tests/utils.test.ts",
    "tests/unit/utils.test.ts"
  ],
  "filesSkipped": [],
  "oldPath": "tests/utils.test.ts",
  "newPath": "tests/unit/utils.test.ts",
  "typeErrors": "none"
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/unit/utils.test.ts
import { greetUser } from "../../src/utils";

console.log(greetUser("Test"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
