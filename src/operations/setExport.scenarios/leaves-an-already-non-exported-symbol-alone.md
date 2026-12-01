# leaves an already-non-exported symbol alone

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function foo() {
  return 1;
}
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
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
function foo() {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
