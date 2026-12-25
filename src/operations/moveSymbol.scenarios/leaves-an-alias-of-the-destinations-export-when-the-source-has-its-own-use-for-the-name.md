# leaves an alias of the destination's export when the source has its own use for the name

The moved function's parameter is also called `rate`, so using the destination's name for `base` would read the parameter instead. The move keeps `base` and reports that the destination doesn't define it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import { rate as base } from "./b";

export const moved = (rate: number) => base * rate;

export const doubled = base * 2;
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
  "status": "warn",
  "filesModified": [
    "src/a.ts",
    "src/b.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": [
    {
      "file": "src/b.ts",
      "line": 3,
      "col": 40,
      "code": 2304,
      "message": "Cannot find name 'base'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/a.ts
import { rate as base } from "./b";

export const doubled = base * 2;
```

```ts src/b.ts
export const rate = 1;

export const moved = (rate: number) => base * rate;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
