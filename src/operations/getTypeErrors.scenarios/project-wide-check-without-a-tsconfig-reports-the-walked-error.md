# a project-wide check on a workspace with no tsconfig still reports a walked file's error

With no tsconfig there is no program to defer to, so the workspace walk is the only file set —
narrowing to a nonexistent tsconfig scope would silently report a clean bill of health instead.

## Given

a workspace with a type error and no tsconfig.json anywhere in it

```ts src/broken.ts
const broken: number = "not a number";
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
      "file": "src/broken.ts",
      "line": 1,
      "col": 7,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "errorCount": 1,
  "truncated": false,
  "checked": {
    "files": 1,
    "tsconfig": null
  },
  "unchecked": {
    "files": 0,
    "reason": "no tsconfig",
    "otherConfigs": []
  }
}
```

```ts src/broken.ts
const broken: number = "not a number";
```
