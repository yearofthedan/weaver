# refuses a name shared by function overloads

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
function foo(x: number): number;
function foo(x: string): string;
function foo(x: any): any {
  return x;
}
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
  "message": "Symbol 'foo' has 3 top-level declarations in src/a.ts. Overloaded and duplicated names are not supported."
}
```

```ts src/a.ts
function foo(x: number): number;
function foo(x: string): string;
function foo(x: any): any {
  return x;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
