# finds every reference to a symbol from its declaration

The declaration itself, each import, the re-export and every call are listed; the symbol name is read from the first reference's span.

## Given

a function called twice from one file, re-exported by another, and called from a test file the tsconfig does not include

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
console.log(greetUser("Again"));
```

```ts src/index.ts
export { greetUser } from "./utils";
```

```ts tests/utils.test.ts
import { greetUser } from "../src/utils";

console.log(greetUser("Test"));
```

## When

```sh
weaver find-references '{"file": "src/utils.ts", "line": 1, "col": 17}'
```

## Then

```json
{
  "status": "success",
  "symbolName": "greetUser",
  "references": [
    {
      "file": "src/utils.ts",
      "line": 1,
      "col": 17,
      "length": 9
    },
    {
      "file": "src/index.ts",
      "line": 1,
      "col": 10,
      "length": 9
    },
    {
      "file": "src/main.ts",
      "line": 1,
      "col": 10,
      "length": 9
    },
    {
      "file": "src/main.ts",
      "line": 3,
      "col": 13,
      "length": 9
    },
    {
      "file": "src/main.ts",
      "line": 4,
      "col": 13,
      "length": 9
    },
    {
      "file": "tests/utils.test.ts",
      "line": 1,
      "col": 10,
      "length": 9
    },
    {
      "file": "tests/utils.test.ts",
      "line": 3,
      "col": 13,
      "length": 9
    }
  ]
}
```

```ts src/index.ts
export { greetUser } from "./utils";
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
console.log(greetUser("Again"));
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

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
