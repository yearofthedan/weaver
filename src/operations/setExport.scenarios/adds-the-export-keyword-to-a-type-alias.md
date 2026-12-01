# adds the export keyword to a type alias

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
type Foo = number;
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
export type Foo = number;
```

Unchanged: tsconfig.json
