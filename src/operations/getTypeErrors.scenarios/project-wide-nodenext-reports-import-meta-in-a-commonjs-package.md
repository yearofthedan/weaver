# a project-wide check under NodeNext still reports import.meta as an error in a CommonJS package

Pins that the fix does not overcorrect — a package with no "type" field (or "commonjs")
still resolves as CommonJS, so import.meta stays an error.

## Given

a package.json with no "type" field, a NodeNext tsconfig, and one file that uses
import.meta — the file resolves as CommonJS, so import.meta stays an error

```json package.json
{ "name": "meta-project" }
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

```ts src/main.ts
export const metaValue = import.meta;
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
      "col": 26,
      "code": 1470,
      "message": "The 'import.meta' meta-property is not allowed in files which will build into CommonJS output."
    }
  ],
  "errorCount": 1,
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

```json package.json
{ "name": "meta-project" }
```

```ts src/main.ts
export const metaValue = import.meta;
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
