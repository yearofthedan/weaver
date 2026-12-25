# leaves the moved file's imports alone when the rename stays at the same depth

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

```ts tests/renamed.test.ts
import { greetUser } from "../src/utils";
```

## When

```sh
weaver move-file '{"oldPath": "tests/renamed.test.ts", "newPath": "tests/other.test.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "tests/other.test.ts"
  ],
  "filesSkipped": [],
  "oldPath": "tests/renamed.test.ts",
  "newPath": "tests/other.test.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/other.test.ts"
  ]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/other.test.ts
import { greetUser } from "../src/utils";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
