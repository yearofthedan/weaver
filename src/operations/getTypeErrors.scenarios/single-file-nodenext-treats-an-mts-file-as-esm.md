# a single-file check under NodeNext treats an .mts file as ESM regardless of package.json "type"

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
weaver get-type-errors '{"file": "src/esm.mts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [],
  "errorCount": 0,
  "truncated": false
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
