# refuses to un-export a symbol another file imports without using

The import statement itself stops compiling once the export goes, so an unused import
blocks just as a used one does.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function foo() {
  return 1;
}
```

```ts src/b.ts
import { foo } from "./a";
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_IN_USE",
  "message": "Symbol 'foo' in src/a.ts is used by 1 other file(s); un-exporting it would break them: src/b.ts"
}
```

```ts src/a.ts
export function foo() {
  return 1;
}
```

```ts src/b.ts
import { foo } from "./a";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
