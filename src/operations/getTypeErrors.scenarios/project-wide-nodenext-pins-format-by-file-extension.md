# a project-wide check under NodeNext pins format by file extension rather than package.json "type"

Same package (no "type" field, so CommonJS is the default) holds one .mts file and one
.cts file — the .mts file resolves as ESM (no import.meta error) and the .cts file
resolves as CommonJS (import.meta is an error), regardless of that shared default.

## Given

No package.json "type" field (so CommonJS is the default), with one .mts file and one
.cts file — the file extension pins each file's format regardless of that default.

```json package.json
{ "name": "mixed" }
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

```ts src/esm.mts
export const x = import.meta;
```

```ts src/cjs.cts
export const y = import.meta;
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
      "file": "src/cjs.cts",
      "line": 1,
      "col": 18,
      "code": 1470,
      "message": "The 'import.meta' meta-property is not allowed in files which will build into CommonJS output."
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
{ "name": "mixed" }
```

```cts src/cjs.cts
export const y = import.meta;
```

```mts src/esm.mts
export const x = import.meta;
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
