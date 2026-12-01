# a project-wide check names the sibling tsconfig covering an excluded file

tsconfig.test.json covers tests/, but get-type-errors with no tsconfig argument answers
for tsconfig.json alone — the excluded file's own config is named in otherConfigs rather
than silently checked too.

## Given

a tsconfig scoping to src, with a clean file inside it and a type error in a test file
that scope excludes, plus a sibling tsconfig.test.json covering the tests/ directory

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

```json tsconfig.test.json
{
  "compilerOptions": { "strict": true },
  "include": ["tests"]
}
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
    "otherConfigs": [
      "tsconfig.test.json"
    ]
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

```json tsconfig.test.json
{
  "compilerOptions": { "strict": true },
  "include": ["tests"]
}
```
