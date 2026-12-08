# replaces a function with a const of the same name when forced

The declarations differ in kind; the destination's function goes.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const FOO = 1;
```

```ts src/b.ts
export function FOO(): void {}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "FOO", "destFile": "src/b.ts", "force": true}'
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
  "symbolName": "FOO",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
```

```ts src/b.ts
export const FOO = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
