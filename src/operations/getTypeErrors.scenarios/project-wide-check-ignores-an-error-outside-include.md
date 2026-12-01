# a project-wide check reports nothing for an error outside the tsconfig's include

## Given

A tsconfig scoping to src, a clean file inside it, and a type error in a test file the
tsconfig excludes.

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
    "files": 1,
    "reason": "outside tsconfig.json",
    "otherConfigs": []
  }
}
```

```ts src/ok.ts
export const value: number = 1;
```

```ts tests/broken.test.ts
const broken: number = "not a number";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```
