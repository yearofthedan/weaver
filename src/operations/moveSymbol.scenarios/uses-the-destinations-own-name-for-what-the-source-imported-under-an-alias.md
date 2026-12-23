# uses the destination's own name for what the source imported under an alias

The source imports `rate` from the destination as `base`, and the moved function uses it. The source is left importing it as `rate` too, and the properties and exports called `base` keep their name.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import { rate as base } from "./b";

export function moved(): { base: number } {
  return { base };
}

export const doubled = base * 2;

export { base };
```

```ts src/b.ts
export const rate = 1;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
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
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
import { rate } from "./b";

export const doubled = rate * 2;

export { rate as base };
```

```ts src/b.ts
export const rate = 1;

export function moved(): { base: number } {
  return { base: rate };
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
