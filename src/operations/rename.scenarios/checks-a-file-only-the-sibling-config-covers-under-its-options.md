# checks a file only the sibling config covers under that config's options

`tsconfig.json` covers `src` without the DOM lib; `tsconfig.test.json` extends it for `test/` and
adds DOM. The rename writes `test/a.test.ts`, which no config but the sibling names, so the DOM
types it uses must be judged under the sibling's options rather than `tsconfig.json`'s.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true,
    "lib": ["ES2022"]
  },
  "include": ["src/**/*.ts"]
}
```

```json tsconfig.test.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "lib": ["ES2022", "DOM"] },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

```ts src/a.ts
export function greet(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greet } from "./a";

export const greeting = greet("World");
```

```ts test/a.test.ts
import { greet } from "../src/a";

export const heading = document.querySelector("h1");
export const testGreeting = greet("Test");
```

## When

```sh
weaver rename '{"file": "src/a.ts", "line": 1, "col": 17, "newName": "greetPerson"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/main.ts",
    "test/a.test.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greet",
  "newName": "greetPerson",
  "locationCount": 5,
  "nameMatches": [
    {
      "file": "src/main.ts",
      "line": 3,
      "col": 14,
      "name": "greeting",
      "kind": "VariableDeclaration"
    },
    {
      "file": "test/a.test.ts",
      "line": 4,
      "col": 14,
      "name": "testGreeting",
      "kind": "VariableDeclaration"
    }
  ],
  "typeErrors": "none"
}
```

```ts src/a.ts
export function greetPerson(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetPerson } from "./a";

export const greeting = greetPerson("World");
```

```ts test/a.test.ts
import { greetPerson } from "../src/a";

export const heading = document.querySelector("h1");
export const testGreeting = greetPerson("Test");
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true,
    "lib": ["ES2022"]
  },
  "include": ["src/**/*.ts"]
}
```

```json tsconfig.test.json
{
  "extends": "./tsconfig.json",
  "compilerOptions": { "lib": ["ES2022", "DOM"] },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```
