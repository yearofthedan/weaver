# refuses to delete a file that does not exist, leaving the workspace alone

## Given

a file importing the missing path

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
import { gone } from "./missing";
export const x = gone;
```

## When

```sh
weaver delete-file '{"file": "src/missing.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "FILE_NOT_FOUND",
  "message": "File not found: src/missing.ts"
}
```

```ts src/lib.ts
import { gone } from "./missing";
export const x = gone;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
