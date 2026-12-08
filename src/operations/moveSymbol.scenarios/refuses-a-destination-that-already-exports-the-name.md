# refuses a destination that already exports the name

Source, destination and importer all stay as they were.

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
export const FOO = 42;
```

```ts src/importer.ts
import { FOO } from "./a";

export const x = FOO;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "FOO", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "SYMBOL_EXISTS",
  "message": "Symbol 'FOO' already exists as an export in src/b.ts. Pass force: true to replace the existing declaration with the source version."
}
```

```ts src/a.ts
export const FOO = 1;
```

```ts src/b.ts
export const FOO = 42;
```

```ts src/importer.ts
import { FOO } from "./a";

export const x = FOO;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
