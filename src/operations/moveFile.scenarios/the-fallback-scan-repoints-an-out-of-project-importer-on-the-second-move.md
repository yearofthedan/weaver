# the fallback scan repoints an out-of-project importer on the second move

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

```ts src/main.ts
import { greetUser } from "./utils";

export { greetUser };
```

```ts scripts/run.ts
import { greetUser } from "../src/main";

console.log(greetUser("world"));
```

## When

```sh
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "lib/utils.ts"}'
```

```sh
weaver move-file '{"oldPath": "src/main.ts", "newPath": "dist/main.ts"}'
```

## Then

```ts dist/main.ts
import { greetUser } from "../lib/utils";

export { greetUser };
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts scripts/run.ts
import { greetUser } from "../dist/main";

console.log(greetUser("world"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
