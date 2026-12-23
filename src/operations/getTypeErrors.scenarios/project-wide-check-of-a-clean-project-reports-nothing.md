# a project-wide check of a clean project reports nothing

## Given

A tsconfig and one file with no type errors.

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```

```ts src/main.ts
export const value: number = 1;
```

## When

```sh
weaver get-type-errors '{}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [],
  "errorCount": 0,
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

```ts src/main.ts
export const value: number = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```
