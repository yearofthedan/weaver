# a re-export of itself inside the deleted file is not counted

The deleted file is skipped when importers are collected, so its own `export * from "./target"` is not counted: only the importer's declaration is.

## Given

a target that re-exports itself, and one importer

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export * from "./target";
export const x = 1;
```

```ts src/importer.ts
import { x } from "./target";
export const y = x;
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
      "message": "Cannot find name 'x'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/importer.ts
export const y = x;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
