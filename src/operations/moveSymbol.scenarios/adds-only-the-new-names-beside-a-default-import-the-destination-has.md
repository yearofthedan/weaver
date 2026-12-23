# adds only the new names beside a default import the destination has

The moved declaration uses `Shape` and `unit`. The destination already imports the default export as `Shape`, so only `unit` is added.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import Shape, { unit } from "./shape";

export const moved = () => Shape.sides * unit;
```

```ts src/b.ts
import Shape from "./shape";

export const kept = new Shape();
```

```ts src/shape.ts
export default class Shape {
  static sides = 4;
}

export const unit = 1;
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
```

```ts src/b.ts
import Shape, { unit } from "./shape";

export const kept = new Shape();

export const moved = () => Shape.sides * unit;
```

```ts src/shape.ts
export default class Shape {
  static sides = 4;
}

export const unit = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
