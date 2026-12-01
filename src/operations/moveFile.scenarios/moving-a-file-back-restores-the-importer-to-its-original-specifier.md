# moving a file back restores the importer to its original specifier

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

```sh
weaver move-file '{"oldPath": "lib/utils.ts", "newPath": "src/utils.ts"}'
```

## Then

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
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
