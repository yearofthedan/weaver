# a project-wide check still reports an error in a file outside include that an included file imports

lib/helper.ts sits outside the tsconfig's include, but src/main.ts (inside include) imports it, so a
real build type-checks it too — this pins that the narrowing follows the compiler's own module
resolution rather than a plain filter to include's raw file list, which would silently miss it.

## Given

a tsconfig scoping to src, whose only file imports a broken sibling outside that scope

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```

```ts src/ok.ts
export const value: number = 1;
```

```ts tests/broken.test.ts
const broken: number = "not a number";
```

```ts src/main.ts
import { broken } from "../lib/helper";

console.log(broken);
```

```ts lib/helper.ts
export const broken: number = "not a number";
```

## When

```sh
weaver get-type-errors '{}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "lib/helper.ts",
      "line": 1,
      "col": 14,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "errorCount": 1,
  "truncated": false,
  "checked": {
    "files": 3,
    "tsconfig": "tsconfig.json"
  },
  "unchecked": {
    "files": 1,
    "reason": "outside tsconfig.json",
    "otherConfigs": []
  }
}
```

```ts lib/helper.ts
export const broken: number = "not a number";
```

```ts src/main.ts
import { broken } from "../lib/helper";

console.log(broken);
```

```ts src/ok.ts
export const value: number = 1;
```

```ts tests/broken.test.ts
const broken: number = "not a number";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```
