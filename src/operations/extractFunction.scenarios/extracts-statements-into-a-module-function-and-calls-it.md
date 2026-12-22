# extracts statements into a module function and calls it

The selection's three statements move into a new module-scope function under the given name, and the selection becomes a call to it. The compiler infers `n` as its one parameter.

The new function's body comes back unindented and without spaces around operators or after commas: the refactor is asked for edits with empty format options. That is pinned as it is today and queued in `docs/handoff.md`.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function outer(n: number): void {
  const doubled = n * 2;
  const msg = `Value is ${doubled}`;
  console.log(msg);
}
```

## When

```sh
weaver extract-function '{"file": "src/target.ts", "startLine": 2, "startCol": 3, "endLine": 4, "endCol": 19, "functionName": "logDoubled"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/target.ts"
  ],
  "filesSkipped": [],
  "functionName": "logDoubled",
  "parameterCount": 1,
  "typeErrors": "none"
}
```

```ts src/target.ts
export function outer(n: number): void {
  logDoubled(n);
}

function logDoubled(n: number) {
const doubled=n*2;
const msg=`Value is ${doubled}`;
console.log(msg);
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
