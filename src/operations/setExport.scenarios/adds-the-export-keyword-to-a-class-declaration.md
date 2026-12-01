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
  "filesModified": [
    "src/a.ts"
  ],
  "filesSkipped": [],
  "symbolName": "Foo",
  "typeErrors": "none"
}
```

```ts src/a.ts
export class Foo {}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
