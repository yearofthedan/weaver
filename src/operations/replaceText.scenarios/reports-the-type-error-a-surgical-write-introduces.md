# a surgical write outside the program reports the type error it introduced

dist/gen.ts sits outside the tsconfig's include, so the post-write check has to add the
written file to its program on demand to see the TS2322 the edit introduced.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

```ts dist/gen.ts
export const n: number = MARKER;
```

## When

```sh
weaver replace-text '{"edits": [{"file": "dist/gen.ts", "line": 1, "col": 26, "oldText": "MARKER", "newText": "\"x\""}]}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "dist/gen.ts"
  ],
  "replacementCount": 1,
  "typeErrors": [
    {
      "file": "dist/gen.ts",
      "line": 1,
      "col": 14,
      "code": 2322,
      "message": "Type 'string' is not assignable to type 'number'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false
}
```

```ts dist/gen.ts
export const n: number = "x";
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```
