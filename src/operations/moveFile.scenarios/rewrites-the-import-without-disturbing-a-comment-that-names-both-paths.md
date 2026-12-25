# rewrites the import without disturbing a comment that names both paths

## Given

an out-of-project test whose comment names both the old and the new path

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

```ts tests/import-with-comment.ts
// TODO: migrate logic from ../src/utils to ../lib/utils
import { greetUser } from "../src/utils";

console.log(greetUser("test"));
```

## When

```sh
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "lib/utils.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "tests/import-with-comment.ts",
    "lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/import-with-comment.ts",
    "lib/utils.ts"
  ]
}
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/import-with-comment.ts
// TODO: migrate logic from ../src/utils to ../lib/utils
import { greetUser } from "../lib/utils";

console.log(greetUser("test"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
