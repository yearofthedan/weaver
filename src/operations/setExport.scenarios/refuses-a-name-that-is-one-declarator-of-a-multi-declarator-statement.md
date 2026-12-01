# refuses a name that is one declarator of a multi-declarator statement

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
const a = 1,
  foo = 2;
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": true}'
```

## Then

```json
{
  "status": "error",
  "error": "NOT_SUPPORTED",
  "message": "Symbol 'foo' in src/a.ts is one of several declarators in a single statement. Split the statement first — changing it would carry the siblings along."
}
```

```ts src/a.ts
const a = 1,
  foo = 2;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
