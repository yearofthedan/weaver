# finds an importer that names the file through a path alias

## Given

a tsconfig mapping `@/*` to `src/*`, and a file importing through the alias

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "@/utils";

console.log(greetUser("World"));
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
      "file": "src/main.ts",
      "line": 1,
      "col": 28,
      "length": 7
    }
  ]
}
```

```ts src/main.ts
import { greetUser } from "@/utils";

console.log(greetUser("World"));
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "baseUrl": ".",
    "paths": { "@/*": ["src/*"] }
  },
  "include": ["src/**/*.ts"]
}
```
