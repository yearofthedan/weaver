# exports a declaration alongside an export statement naming a different symbol

An `export { }` statement only rules the declaration out when it names that declaration; one
covering a different symbol leaves this declaration free to take the keyword.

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

const bar = 2;
export { bar };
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
export function foo() {
  return 1;
}

const bar = 2;
export { bar };
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
