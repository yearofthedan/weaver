# lists every kind of import of the file, inside and outside the tsconfig

Each reference spans the specifier text inside its quotes. tests/ sits outside `include` and is still listed.

## Given

a file imported by name, by type only, dynamically, through a re-export and from a test file the tsconfig does not include, beside a file that imports something else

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

```ts src/types.ts
import type { greetUser } from "./utils";

export type Greet = typeof greetUser;
```

```ts src/lazy.ts
export async function load() {
  const mod = await import("./utils");
  return mod.greetUser("Lazy");
}
```

```ts src/index.ts
export * from "./utils";
```

```ts src/other.ts
import { load } from "./lazy";

void load();
```

```ts tests/utils.test.ts
import { greetUser } from "../src/utils";

console.log(greetUser("Test"));
```

## When

```sh
weaver find-importers '{"file": "src/utils.ts"}'
```

## Then

```json
{
  "status": "success",
  "fileName": "utils.ts",
  "references": [
    {
      "file": "src/index.ts",
      "line": 1,
      "col": 16,
      "length": 7
    },
    {
      "file": "src/lazy.ts",
      "line": 2,
      "col": 29,
      "length": 7
    },
    {
      "file": "src/main.ts",
      "line": 1,
      "col": 28,
      "length": 7
    },
    {
      "file": "src/types.ts",
      "line": 1,
      "col": 33,
      "length": 7
    },
    {
      "file": "tests/utils.test.ts",
      "line": 1,
      "col": 28,
      "length": 12
    }
  ]
}
```

```ts src/index.ts
export * from "./utils";
```

```ts src/lazy.ts
export async function load() {
  const mod = await import("./utils");
  return mod.greetUser("Lazy");
}
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

```ts src/other.ts
import { load } from "./lazy";

void load();
```

```ts src/types.ts
import type { greetUser } from "./utils";

export type Greet = typeof greetUser;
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
