# extracts from a nested function to module scope

The compiler offers a scope for each enclosing function as well as the module. The operation takes the outermost, so the new function lands at module scope rather than inside `outer`.

The new function's body comes back unindented and without spaces around operators or after commas: the refactor is asked for edits with empty format options. That is pinned as it is today and queued in `docs/handoff.md`.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function outer() {
  function inner(a: number, b: number) {
    const sum = a + b;
    return sum;
  }
  return inner(1, 2);
}
```

## When

```sh
weaver extract-function '{"file": "src/target.ts", "startLine": 3, "startCol": 5, "endLine": 3, "endCol": 22, "functionName": "add"}'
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
export function outer() {
  function inner(a: number, b: number) {
    const sum = add(a,b);
    return sum;
  }
  return inner(1, 2);
}

function add(a: number,b: number) {
return a+b;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
