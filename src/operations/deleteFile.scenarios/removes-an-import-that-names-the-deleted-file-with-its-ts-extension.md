# removes an import that names the deleted file with its .ts extension

A specifier ending in `.ts` resolves to the same file as the extensionless one, so it is removed too.

## Given

a target and one importer whose specifier carries the .ts extension

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function targetFn(): string {
  return "target";
}
```

```ts src/explicit-ext.ts
import { targetFn } from "./target.ts";
const _ = targetFn();
```

## When

```sh
weaver delete-file '{"file": "src/target.ts"}'
```

## Then

```json
{
  "status": "warn",
  "deletedFile": "src/target.ts",
  "filesModified": [
    "src/explicit-ext.ts"
  ],
  "filesSkipped": [],
  "importRefsRemoved": 1,
  "typeErrors": [
    {
      "file": "src/explicit-ext.ts",
      "line": 1,
      "col": 11,
      "code": 2304,
      "message": "Cannot find name 'targetFn'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/explicit-ext.ts
const _ = targetFn();
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
