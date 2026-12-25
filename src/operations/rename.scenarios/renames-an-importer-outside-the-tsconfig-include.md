# renames an importer outside the tsconfig include

The project loads files the include leaves out, so a test file that imports the symbol is renamed too.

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
weaver rename '{"file": "src/utils.ts", "line": 1, "col": 17, "newName": "greetPerson"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/utils.ts",
    "tests/utils.test.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greetUser",
  "newName": "greetPerson",
  "locationCount": 3,
  "nameMatches": [],
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/utils.test.ts"
  ]
}
```

```ts src/utils.ts
export function greetPerson(name: string): string {
  return `Hello, ${name}`;
}
```

```ts tests/utils.test.ts
import { greetPerson } from "../src/utils";

console.log(greetPerson("Test"));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
