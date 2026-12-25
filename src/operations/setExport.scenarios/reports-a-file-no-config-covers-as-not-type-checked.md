# reports a file no config covers as not type checked

`scripts/release.ts` is outside the config's `include` and no other config names it, so there is
nothing to judge it under: the write succeeds and the response says which file went unchecked
instead of checking it under the nearest config's options.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts scripts/release.ts
export function bump() {
  return 1;
}
```

## When

```sh
weaver set-export '{"file": "scripts/release.ts", "symbolName": "bump", "exported": false}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "scripts/release.ts"
  ],
  "filesSkipped": [],
  "symbolName": "bump",
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "scripts/release.ts"
  ]
}
```

```ts scripts/release.ts
function bump() {
  return 1;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
