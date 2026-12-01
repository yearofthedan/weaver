# a single-file check under NodeNext treats a .cts file as CommonJS regardless of package.json "type"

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
weaver get-type-errors '{"file": "src/cjs.cts"}'
```

## Then

```json
{
  "status": "success",
  "errorCount": 1,
  "truncated": false,
  "diagnostics": [
    {
      "file": "src/cjs.cts",
      "line": 1,
      "col": 18,
      "code": 1470,
      "message": "The 'import.meta' meta-property is not allowed in files which will build into CommonJS output."
    }
  ]
}
```
