# renames a function from a call site in another file

A call site resolves to the same symbol as its declaration, so the rename reaches the declaring file too.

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

console.log(greetUser("World"));
```

## When

```sh
weaver rename '{"file": "src/main.ts", "line": 3, "col": 13, "newName": "sayHello"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/main.ts",
    "src/utils.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "newName": "sayHello",
  "locationCount": 3,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```ts src/main.ts
import { sayHello } from "./utils";

console.log(sayHello("World"));
```

```ts src/utils.ts
export function sayHello(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
