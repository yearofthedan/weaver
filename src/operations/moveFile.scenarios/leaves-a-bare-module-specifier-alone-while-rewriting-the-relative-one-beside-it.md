# leaves a bare module specifier alone while rewriting the relative one beside it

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

```ts tests/mixed.test.ts
import { describe } from "vite-plus/test";
import { greetUser } from "../src/utils";
```

## When

```sh
weaver move-file '{"oldPath": "tests/mixed.test.ts", "newPath": "tests/unit/mixed.test.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "tests/unit/mixed.test.ts"
  ],
  "filesSkipped": [],
  "oldPath": "tests/mixed.test.ts",
  "newPath": "tests/unit/mixed.test.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/unit/mixed.test.ts"
  ]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/unit/mixed.test.ts
import { describe } from "vite-plus/test";
import { greetUser } from "../../src/utils";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
