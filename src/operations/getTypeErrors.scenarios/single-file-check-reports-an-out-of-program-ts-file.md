# a single-file check reports an out-of-program .ts file's error

The tsconfig's include does not reach dist/, but a single-file check adds the named file to
its program on demand and reports its own error rather than a clean answer.

## Given

a tsconfig scoping to src with no source file under it, plus a dist/ file whose declaration rejects its initializer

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

```ts dist/gen.ts
export const n: number = "not-a-number";
```

## When

```sh
weaver get-type-errors '{"file": "dist/gen.ts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "dist/gen.ts",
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

```ts dist/gen.ts
export const n: number = "not-a-number";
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
