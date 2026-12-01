# get-type-errors resolves a relative file argument against the workspace root

file, like tsconfig, must join against the workspace root rather than being read as-is
— an unresolved relative path here previously reported FILE_NOT_FOUND for a file that
does exist, once the caller's own working directory wasn't the workspace.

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
weaver get-type-errors '{"file": "src/ok.ts"}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [],
  "errorCount": 0,
  "truncated": false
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
