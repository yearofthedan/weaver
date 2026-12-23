# renames a function from its declaration and its importer's uses

Naming the declaration renames the function, the import that names it and the call that uses it.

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
weaver rename '{"file": "src/utils.ts", "line": 1, "col": 17, "newName": "greetPerson"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/utils.ts",
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "newName": "greetPerson",
  "locationCount": 3,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```ts src/main.ts
import { greetPerson } from "./utils";

console.log(greetPerson("World"));
```

```ts src/utils.ts
export function greetPerson(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
