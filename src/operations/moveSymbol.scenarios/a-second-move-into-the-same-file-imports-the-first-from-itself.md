# a second move into the same file imports the first from itself

Known wrong, pinned as it behaves today. `Location` references `Span`, which the first call already moved into `src/engine.ts`, and the second call adds `import { Span } from "./engine.js"` to `src/engine.ts` itself — `tsc` rejects that with TS2440. It also leaves the emptied `src/types.ts` holding a dead import of `Span`, and both imports drop the `type` modifier. Tracked in `docs/handoff.md`.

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
import { Span } from "./engine.js";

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
import { Span } from "./engine.js";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "nodenext", "moduleResolution": "nodenext" },
  "include": ["src/**/*.ts"]
}
```
