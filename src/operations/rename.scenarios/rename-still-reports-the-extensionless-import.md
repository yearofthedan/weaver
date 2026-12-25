# renaming an unrelated symbol still reports the extensionless import in the post-write check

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
weaver rename '{"file": "src/helper.ts", "line": 1, "col": 14, "newName": "renamedValue"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/helper.ts",
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "value",
  "newName": "renamedValue",
  "locationCount": 3,
  "nameMatches": [],
  "typeErrors": [
    {
      "file": "src/main.ts",
      "line": 1,
      "col": 30,
      "code": 2835,
      "message": "Relative import paths need explicit file extensions in ECMAScript imports when '--moduleResolution' is 'node16' or 'nodenext'. Did you mean './helper.js'?"
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```json package.json
{ "name": "ext-project", "type": "module" }
```

```ts src/helper.ts
export const renamedValue = 1;
```

```ts src/main.ts
import { renamedValue } from "./helper";
export const doubled = renamedValue * 2;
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
