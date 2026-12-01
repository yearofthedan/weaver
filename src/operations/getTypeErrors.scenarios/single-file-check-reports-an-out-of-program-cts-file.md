# a single-file check reports an out-of-program .cts file's error

dist/cjs.cts is checked by a scenario of its own: one call answers for one file, so a check
that admitted one of the two module extensions and not the other would still pass a case
that only exercised one.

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
weaver get-type-errors '{"file": "dist/cjs.cts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "dist/cjs.cts",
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
