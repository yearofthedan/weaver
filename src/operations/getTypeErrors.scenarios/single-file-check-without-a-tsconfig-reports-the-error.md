# a single-file check with no tsconfig.json in the workspace still reports the file's own error

Companion to the existing project-wide no-tsconfig scenario above — pins that switching
the single-file lookup to the diagnostic service does not regress the no-tsconfig case,
which the existing NO_TSCONFIG_CACHE_KEY shape covers.

## Given

a workspace with a type error and no tsconfig.json anywhere in it

```ts broken.ts
const broken: number = "not a number";
```

## When

```sh
weaver get-type-errors '{"file": "broken.ts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "broken.ts",
      "line": 1,
      "col": 7,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "errorCount": 1,
  "truncated": false
}
```

```ts broken.ts
const broken: number = "not a number";
```
