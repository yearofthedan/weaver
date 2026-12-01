# a project-wide check with a named tsconfig that doesn't exist reports FILE_NOT_FOUND

A missing tsconfig can't answer for anything — engine selection reads it directly
rather than tolerating a miss the way discovery does, so this must fail before
either engine is ever chosen.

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
weaver get-type-errors '{"tsconfig": "does-not-exist.json"}'
```

## Then

```json
{
  "status": "error",
  "error": "FILE_NOT_FOUND",
  "message": "tsconfig not found: does-not-exist.json"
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
