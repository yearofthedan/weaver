# adds the export keyword to an interface declaration

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
interface Foo {}
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "Foo", "exported": true}'
```

## Then

```json
{
  "status": "success",
  "typeErrors": "none",
  "filesModified": ["src/a.ts"],
  "filesSkipped": [],
  "symbolName": "Foo"
}
```

```ts src/a.ts
export interface Foo {}
```

Unchanged: tsconfig.json
