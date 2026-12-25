# keeps an importer's other imports and counts each removed declaration

Only declarations naming the deleted file go. An import of a sibling module and an import of a package that does not resolve stay, and each removed declaration counts once, across files.

## Given

a utility imported by two features, and a file importing it beside a feature and an unresolvable package

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function add(a: number, b: number): number {
  return a + b;
}
```

```ts src/featureA.ts
import { add } from "./utils";

export const sumA = add(1, 2);
```

```ts src/featureB.ts
import { add } from "./utils";

export const sumB = add(3, 4);
```

```ts src/combined.ts
import { add } from "./utils";
import { sumA } from "./featureA";
import { something } from "some-external-package-that-does-not-exist";
export const result = add(sumA, 1);
```

## When

```sh
weaver delete-file '{"file": "src/utils.ts"}'
```

## Then

```json
{
  "status": "warn",
  "deletedFile": "src/utils.ts",
  "filesModified": [
    "src/combined.ts",
    "src/featureA.ts",
    "src/featureB.ts"
  ],
  "filesSkipped": [],
  "importRefsRemoved": 3,
  "typeErrors": [
    {
      "file": "src/combined.ts",
      "line": 2,
      "col": 27,
      "code": 2307,
      "message": "Cannot find module 'some-external-package-that-does-not-exist' or its corresponding type declarations."
    },
    {
      "file": "src/combined.ts",
      "line": 3,
      "col": 23,
      "code": 2304,
      "message": "Cannot find name 'add'."
    },
    {
      "file": "src/featureA.ts",
      "line": 1,
      "col": 21,
      "code": 2304,
      "message": "Cannot find name 'add'."
    },
    {
      "file": "src/featureB.ts",
      "line": 1,
      "col": 21,
      "code": 2304,
      "message": "Cannot find name 'add'."
    }
  ],
  "typeErrorCount": 4,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/combined.ts
import { sumA } from "./featureA";
import { something } from "some-external-package-that-does-not-exist";
export const result = add(sumA, 1);
```

```ts src/featureA.ts
export const sumA = add(1, 2);
```

```ts src/featureB.ts
export const sumB = add(3, 4);
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
