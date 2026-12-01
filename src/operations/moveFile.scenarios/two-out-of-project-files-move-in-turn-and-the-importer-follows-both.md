# two out-of-project files move in turn and the importer follows both

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts tests/helper.ts
export function help(): number {
  return 42;
}
```

```ts tests/consumer.test.ts
import { help } from "./helper";

console.log(help());
```

## When

```sh
weaver move-file '{"oldPath": "tests/helper.ts", "newPath": "lib/helper.ts"}'
```

```sh
weaver move-file '{"oldPath": "tests/consumer.test.ts", "newPath": "tests/unit/consumer.test.ts"}'
```

## Then

```ts lib/helper.ts
export function help(): number {
  return 42;
}
```

```ts tests/unit/consumer.test.ts
import { help } from "../../lib/helper";

console.log(help());
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
