# a project-wide check reports an error in a dependency's own type declarations when skipLibCheck is off

badpkg ships a .d.ts with its own type error. tsc -p tsconfig.json checks it because
skipLibCheck is false, and the closure walk reaches it through main.ts's import even
though node_modules sits outside the workspace walk that widens the project for
rename/find-references — pins that project-wide diagnostics follow the compiler's own
module resolution, not the walk.

## Given

a tsconfig with skipLibCheck off, and a workspace file importing a dependency whose
own .d.ts has a type error

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "skipLibCheck": false },
  "include": ["src"]
}
```

```json node_modules/badpkg/package.json
{ "name": "badpkg", "version": "1.0.0", "types": "index.d.ts" }
```

```ts node_modules/badpkg/index.d.ts
export declare const fromDependency: number = "SENTINEL";
```

```ts src/main.ts
import { fromDependency } from "badpkg";

console.log(fromDependency);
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
      "file": "node_modules/badpkg/index.d.ts",
      "line": 1,
      "col": 22,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    },
    {
      "file": "node_modules/badpkg/index.d.ts",
      "line": 1,
      "col": 47,
      "code": 1039,
      "message": "Initializers are not allowed in ambient contexts."
    }
  ],
  "errorCount": 2,
  "truncated": false,
  "checked": {
    "files": 1,
    "tsconfig": "tsconfig.json"
  },
  "unchecked": {
    "files": 0,
    "reason": "outside tsconfig.json",
    "otherConfigs": []
  }
}
```

```ts node_modules/badpkg/index.d.ts
export declare const fromDependency: number = "SENTINEL";
```

```json node_modules/badpkg/package.json
{ "name": "badpkg", "version": "1.0.0", "types": "index.d.ts" }
```

```ts src/main.ts
import { fromDependency } from "badpkg";

console.log(fromDependency);
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "skipLibCheck": false },
  "include": ["src"]
}
```
