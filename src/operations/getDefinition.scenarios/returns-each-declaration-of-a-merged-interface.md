# returns each declaration of a merged interface

## Given

an interface declared twice in one file and used in another

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/shape.ts
export interface Shape {
  width: number;
}

export interface Shape {
  height: number;
}
```

```ts src/main.ts
import type { Shape } from "./shape";

export const square: Shape = { width: 1, height: 1 };
```

## When

```sh
weaver get-definition '{"file": "src/main.ts", "line": 3, "col": 23}'
```

## Then

```json
{
  "status": "success",
  "symbolName": "Shape",
  "definitions": [
    {
      "file": "src/shape.ts",
      "line": 1,
      "col": 18,
      "length": 5
    },
    {
      "file": "src/shape.ts",
      "line": 5,
      "col": 18,
      "length": 5
    }
  ]
}
```

```ts src/main.ts
import type { Shape } from "./shape";

export const square: Shape = { width: 1, height: 1 };
```

```ts src/shape.ts
export interface Shape {
  width: number;
}

export interface Shape {
  height: number;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
