# removes every import and re-export of the deleted file

Each declaration whose specifier resolves to the deleted file goes: a named import, a type-only import, `export *` and a named re-export. The importers' uses of the removed names stay, so the type check reports them for every importer a config covers — and the importer under tests/ is reported unchecked instead.

## Given

a target with two exports, an importer using both, a barrel re-exporting it, and an importer under tests/ that the tsconfig does not include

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

export type TargetType = { value: string };
```

```ts src/importer.ts
import type { TargetType } from "./target";
import { targetFn } from "./target";

export function useTarget(): string {
  const t: TargetType = { value: targetFn() };
  return t.value;
}
```

```ts src/barrel.ts
export * from "./target";
export { targetFn } from "./target";
```

```ts tests/out-of-project.ts
import { targetFn } from "../src/target";

console.log(targetFn());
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
    "src/barrel.ts",
    "src/importer.ts",
    "tests/out-of-project.ts"
  ],
  "filesSkipped": [],
  "importRefsRemoved": 5,
  "typeErrors": [
    {
      "file": "src/importer.ts",
      "line": 2,
      "col": 12,
      "code": 2304,
      "message": "Cannot find name 'TargetType'."
    },
    {
      "file": "src/importer.ts",
      "line": 2,
      "col": 34,
      "code": 2304,
      "message": "Cannot find name 'targetFn'."
    }
  ],
  "typeErrorCount": 2,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "tests/out-of-project.ts"
  ]
}
```

```ts src/barrel.ts
```

```ts src/importer.ts
export function useTarget(): string {
  const t: TargetType = { value: targetFn() };
  return t.value;
}
```

```ts tests/out-of-project.ts
console.log(targetFn());
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
