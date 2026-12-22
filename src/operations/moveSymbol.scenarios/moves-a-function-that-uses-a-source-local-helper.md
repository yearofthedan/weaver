# moves a function that uses a source-local helper

Known wrong, pinned as it behaves today. `double` is not exported and stays in `src/a.ts`, where `increaseTwofold` also uses it, so `quadruple` arrives in `src/b.ts` calling a name it cannot see.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function double(n: number): number {
  return n * 2;
}

export function quadruple(n: number): number {
  return double(double(n));
}

export function increaseTwofold(n: number): number {
  return double(n);
}
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "quadruple", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "quadruple",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": [
    {
      "file": "src/b.ts",
      "line": 2,
      "col": 10,
      "code": 2304,
      "message": "Cannot find name 'double'."
    },
    {
      "file": "src/b.ts",
      "line": 2,
      "col": 17,
      "code": 2304,
      "message": "Cannot find name 'double'."
    }
  ],
  "typeErrorCount": 2,
  "typeErrorsTruncated": false
}
```

```ts src/a.ts
function double(n: number): number {
  return n * 2;
}

export function increaseTwofold(n: number): number {
  return double(n);
}
```

```ts src/b.ts
export function quadruple(n: number): number {
  return double(double(n));
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
