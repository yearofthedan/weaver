# leaves an already-exported symbol alone

A retry after a crash mid-write must read as done, not as a fresh change — the empty
filesModified is what tells a caller "already in that state" apart from a failure.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function foo() {
  return 1;
}
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": true}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [],
  "filesSkipped": [],
  "symbolName": "foo"
}
```

```ts src/a.ts
export function foo() {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
