# leaves a .js specifier alone when a real .js file sits beside the moved one

## Given

a hand-written utils.js next to utils.ts, imported with a .js specifier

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

```js src/utils.js
// this is an actual JS file
export function greetUser(name) {
  return "Hello, " + name;
}
```

```ts src/jsConsumer.ts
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
    "lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "lib/utils.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "lib/utils.ts"
  ]
}
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/jsConsumer.ts
import { greetUser } from "./utils.js";
export { greetUser };
```

```js src/utils.js
// this is an actual JS file
export function greetUser(name) {
  return "Hello, " + name;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
