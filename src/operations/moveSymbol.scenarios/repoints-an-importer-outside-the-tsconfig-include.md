# repoints an importer outside the tsconfig include

`tests/` is outside `include`, so the compiler's own project never sees `tests/utils.test.ts`; the workspace scan finds it.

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
weaver move-symbol '{"sourceFile": "src/utils.ts", "symbolName": "greetUser", "destFile": "src/helpers.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/utils.ts",
    "src/helpers.ts",
    "tests/utils.test.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "sourceFile": "src/utils.ts",
  "destFile": "src/helpers.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/utils.test.ts"
  ]
}
```

```ts src/helpers.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/utils.ts
```

```ts tests/utils.test.ts
import { greetUser } from "../src/helpers";

console.log(greetUser("Test"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
