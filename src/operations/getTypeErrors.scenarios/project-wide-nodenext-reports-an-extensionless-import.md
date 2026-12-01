# a project-wide check under NodeNext reports an extensionless relative import as an error in an ESM package

ts-morph's own diagnostics used to answer errorCount 0 here, where a real build reports
TS2835.

## Given

An ESM package under NodeNext where main.ts imports a sibling without a file extension —
the case a real build rejects, which ts-morph's own diagnostics used to miss entirely.

```json package.json
{ "name": "ext-project", "type": "module" }
```

```json tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

```ts src/helper.ts
export const value = 1;
```

```ts src/main.ts
import { value } from "./helper";
export const doubled = value * 2;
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
      "file": "src/main.ts",
      "line": 1,
      "col": 23,
      "code": 2835,
      "message": "Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './helper.js'?"
    }
  ],
  "errorCount": 1,
  "truncated": false,
  "checked": {
    "files": 2,
    "tsconfig": "tsconfig.json"
  },
  "unchecked": {
    "files": 0,
    "reason": "outside tsconfig.json",
    "otherConfigs": []
  }
}
```

```json package.json
{ "name": "ext-project", "type": "module" }
```

```ts src/helper.ts
export const value = 1;
```

```ts src/main.ts
import { value } from "./helper";
export const doubled = value * 2;
```

```json tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```
