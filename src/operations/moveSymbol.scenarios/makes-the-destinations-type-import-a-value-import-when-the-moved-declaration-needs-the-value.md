# makes the destination's type import a value import when the moved declaration needs the value

The destinations import the namespace and the default export with `import type`, and each moved declaration calls through one of them.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
import * as paths from "./paths";
import Shape from "./shape";

export const separator = () => paths.sep;

export const sides = () => Shape.sides;
```

```ts src/b.ts
import type * as paths from "./paths";

export type Kept = paths.Sep;
```

```ts src/c.ts
import type Shape from "./shape";

export type Kept = Shape;
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;
```

```ts src/shape.ts
export default class Shape {
  static sides = 4;
}

export const unit = 1;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "separator", "destFile": "src/b.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "sides", "destFile": "src/c.ts"}'
```

## Then

```ts src/a.ts
```

```ts src/b.ts
import * as paths from "./paths";

export type Kept = paths.Sep;

export const separator = () => paths.sep;
```

```ts src/c.ts
import Shape from "./shape";

export type Kept = Shape;

export const sides = () => Shape.sides;
```

```ts src/paths.ts
export const sep = "/";

export type Sep = string;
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
