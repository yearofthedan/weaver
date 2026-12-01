# a project-wide check resolves a nested tsconfig path against the workspace root

The tsconfig argument sits in a subdirectory, not the workspace root — pins that
resolution joins it against the workspace, not against wherever the process
calling in happens to be, which a bare filename can't tell apart from.

## Given

a-scoped-ts-project plus a tsconfig nested under config/ that covers tests/ via a
relative include

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```

```ts src/ok.ts
export const value: number = 1;
```

```ts tests/broken.test.ts
const broken: number = "not a number";
```

```json config/tsconfig.nested.json
{
  "compilerOptions": { "strict": true },
  "include": ["../tests"]
}
```

## When

```sh
weaver get-type-errors '{"tsconfig": "config/tsconfig.nested.json"}'
```

## Then

```json
{
  "status": "success",
  "errorCount": 1,
  "truncated": false,
  "diagnostics": [
    {
      "file": "tests/broken.test.ts",
      "line": 1,
      "col": 7,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "checked": {
    "files": 1,
    "tsconfig": "config/tsconfig.nested.json"
  },
  "unchecked": {
    "files": 1,
    "reason": "outside config/tsconfig.nested.json",
    "otherConfigs": ["tsconfig.json"]
  }
}
```
