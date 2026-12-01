# a single-file check reports an out-of-program .mts file's error

The .mts file sits outside include; a check that admitted the extension but never added the
file would answer clean.

## Given

a tsconfig scoping to src with no source file under it, plus one .mts and one .cts file under dist/, each rejecting its initializer

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

```ts dist/esm.mts
export const x: number = "not a number";
```

```ts dist/cjs.cts
export const x: number = "not a number";
```

## When

```sh
weaver get-type-errors '{"file": "dist/esm.mts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "dist/esm.mts",
      "line": 1,
      "col": 14,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "errorCount": 1,
  "truncated": false
}
```

```cts dist/cjs.cts
export const x: number = "not a number";
```

```mts dist/esm.mts
export const x: number = "not a number";
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```
