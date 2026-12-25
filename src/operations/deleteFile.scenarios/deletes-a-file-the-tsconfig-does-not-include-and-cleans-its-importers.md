# deletes a file the tsconfig does not include and cleans its importers

The target is outside the tsconfig's `include`, and its importer under `src/` is still found and cleaned.

## Given

a target under tests/ and an importer under src/

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts tests/target.ts
export function targetFn(): string {
  return "target";
}
```

```ts src/importer.ts
import { targetFn } from "../tests/target";
export const y = targetFn();
```

## When

```sh
weaver delete-file '{"file": "tests/target.ts"}'
```

## Then

```json
{
  "status": "warn",
  "deletedFile": "tests/target.ts",
  "filesModified": [
    "src/importer.ts"
  ],
  "filesSkipped": [],
  "importRefsRemoved": 1,
  "typeErrors": [
    {
      "file": "src/importer.ts",
      "line": 1,
      "col": 18,
      "code": 2304,
      "message": "Cannot find name 'targetFn'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/importer.ts
export const y = targetFn();
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
