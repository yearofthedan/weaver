# replaces the destination's re-export of the symbol when forced

`src/b.ts` re-exports `first` from the source. With `force` that re-export gives way to the declaration, and the importer that went through it is left alone.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const first = 1;
```

```ts src/b.ts
export { first } from "./a";
export const second = 2;
```

```ts src/main.ts
import { first } from "./b";

export const total = first + 1;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "first", "destFile": "src/b.ts", "force": true}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "first",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
```

```ts src/b.ts
export const second = 2;

export const first = 1;
```

```ts src/main.ts
import { first } from "./b";

export const total = first + 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
