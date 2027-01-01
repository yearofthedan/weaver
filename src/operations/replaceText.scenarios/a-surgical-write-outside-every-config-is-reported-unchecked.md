# a surgical write outside every config is reported unchecked

dist/gen.ts sits outside the tsconfig's include, and no other config names it, so there is no
config to judge it under: the response lists it as not type checked rather than reporting an
error under the tsconfig's options.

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
  "filesSkipped": [],
  "replacementCount": 1,
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "dist/gen.ts"
  ]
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
