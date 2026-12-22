# a second move into the same file adds no import of the first

`Location` references `Span`, which the first call already moved into `src/engine.ts`, so the second call adds no import of `Span` there, and the emptied `src/types.ts` keeps none.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "nodenext", "moduleResolution": "nodenext" },
  "include": ["src/**/*.ts"]
}
```

```json package.json
{ "type": "module" }
```

```ts src/types.ts
export interface Span {
  start: number;
}

export interface Location {
  file: string;
  span: Span;
}
```

```ts src/main.ts
import type { Location } from "./types.js";

export const here: Location = { file: "a", span: { start: 0 } };
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/types.ts", "symbolName": "Span", "destFile": "src/engine.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/types.ts", "symbolName": "Location", "destFile": "src/engine.ts"}'
```

## Then

```json package.json
{ "type": "module" }
```

```ts src/engine.ts
export interface Span {
  start: number;
}

export interface Location {
  file: string;
  span: Span;
}
```

```ts src/main.ts
import type { Location } from "./engine.js";

export const here: Location = { file: "a", span: { start: 0 } };
```

```ts src/types.ts
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "nodenext", "moduleResolution": "nodenext" },
  "include": ["src/**/*.ts"]
}
```
