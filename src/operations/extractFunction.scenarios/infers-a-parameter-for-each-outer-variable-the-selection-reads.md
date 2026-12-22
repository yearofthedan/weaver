# infers a parameter for each outer variable the selection reads

The selected expression reads `x` and `y` from the enclosing function, so the extracted function takes both.

The new function's body comes back unindented and without spaces around operators or after commas: the refactor is asked for edits with empty format options. That is pinned as it is today and queued in `docs/handoff.md`.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function compute(x: number, y: number): number {
  const sum = x + y;
  return sum;
}
```

## When

```sh
weaver extract-function '{"file": "src/target.ts", "startLine": 2, "startCol": 15, "endLine": 2, "endCol": 19, "functionName": "add"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/target.ts"
  ],
  "filesSkipped": [],
  "functionName": "add",
  "parameterCount": 2,
  "typeErrors": "none"
}
```

```ts src/target.ts
export function compute(x: number, y: number): number {
  const sum = add(x,y);
  return sum;
}

function add(x: number,y: number) {
return x+y;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
