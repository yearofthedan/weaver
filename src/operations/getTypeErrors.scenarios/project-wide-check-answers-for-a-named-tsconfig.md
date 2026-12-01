# a project-wide check answers for a named tsconfig instead of the discovered one

tsconfig.json (the discovered default) excludes tests/, but naming tsconfig.test.json
directly answers for that config's own program instead — the excluded file's error
surfaces, and checked.tsconfig names the config that actually answered.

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
weaver get-type-errors '{"tsconfig": "tsconfig.test.json"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "tests/broken.test.ts",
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
    "tsconfig": "tsconfig.test.json"
  },
  "unchecked": {
    "files": 1,
    "reason": "outside tsconfig.test.json",
    "otherConfigs": [
      "tsconfig.json"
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
