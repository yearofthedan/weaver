# moves a file and repoints every importer

## Given

an exported utility, imported once from src and once from an out-of-project test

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

```ts tests/utils.test.ts
import { greetUser } from "../src/utils";

console.log(greetUser("Test"));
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
    "src/main.ts",
    "tests/utils.test.ts",
    "lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/utils.test.ts"
  ]
}
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "../lib/utils";

console.log(greetUser("World"));
```

```ts tests/utils.test.ts
import { greetUser } from "../lib/utils";

console.log(greetUser("Test"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
