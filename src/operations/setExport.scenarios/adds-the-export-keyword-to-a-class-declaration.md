# adds the export keyword to a class declaration

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
class Foo {}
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
export class Foo {}
```

Unchanged: tsconfig.json
