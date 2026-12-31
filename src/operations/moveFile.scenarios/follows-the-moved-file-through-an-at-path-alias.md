# follows the moved file through an @ path alias

## Given

a project mapping @/* onto src/*, with the importer using the alias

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
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "src/lib/utils.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/main.ts",
    "src/lib/utils.ts"
  ],
  "filesSkipped": [],
  "oldPath": "src/utils.ts",
  "newPath": "src/lib/utils.ts",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/main.ts",
    "src/lib/utils.ts"
  ]
}
```

```ts src/lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "@/lib/utils";

console.log(greetUser("World"));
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
