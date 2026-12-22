# leaves a section comment above the moved declaration behind

`// Totals` heads a section of `src/a.ts`, set apart from `total` by a blank line, so it stays.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const base = 1;

// Totals

export const total = 2;

export const max = 3;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "total", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "total",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const base = 1;

// Totals

export const max = 3;
```

```ts src/b.ts
export const total = 2;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
