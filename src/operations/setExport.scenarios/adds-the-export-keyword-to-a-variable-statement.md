# adds the export keyword to a variable statement

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
const foo = 1;
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": true}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts"
  ],
  "filesSkipped": [],
  "symbolName": "foo",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const foo = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
