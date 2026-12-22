# takes no parameters when the selection reads nothing from outside

The new function's body comes back unindented and without spaces around operators or after commas: the refactor is asked for edits with empty format options. That is pinned as it is today and queued in `docs/handoff.md`.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/target.ts
export function run(): number {
  const val = 42;
  return val;
}
```

## When

```sh
weaver extract-function '{"file": "src/target.ts", "startLine": 2, "startCol": 15, "endLine": 2, "endCol": 16, "functionName": "magicNumber"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/target.ts"
  ],
  "filesSkipped": [],
  "functionName": "magicNumber",
  "parameterCount": 0,
  "typeErrors": "none"
}
```

```ts src/target.ts
export function run(): number {
  const val = magicNumber();
  return val;
}

function magicNumber() {
return 42;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
