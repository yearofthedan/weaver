# replaces an exported declaration and repoints importers when forced

The destination's `FOO = 42` gives way to the source's `FOO = 1`, and the importer follows.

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
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "FOO", "destFile": "src/b.ts", "force": true}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts",
    "src/importer.ts"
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

```ts src/importer.ts
import { FOO } from "./b.js";

export const x = FOO;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
