# rewrites the .js specifier when the tsconfig resolves modules the node way

Under moduleResolution node a ./utils.js specifier resolves to utils.ts, so the move has to
rewrite it rather than leave it as an unresolved literal.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "moduleResolution": "node" },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/consumer.ts
import { greetUser } from "./utils.js";

export { greetUser };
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
    "src/consumer.ts",
    "lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/consumer.ts",
    "lib/utils.ts"
  ]
}
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/consumer.ts
import { greetUser } from "../lib/utils.js";

export { greetUser };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "moduleResolution": "node" },
  "include": ["src/**/*.ts"]
}
```
