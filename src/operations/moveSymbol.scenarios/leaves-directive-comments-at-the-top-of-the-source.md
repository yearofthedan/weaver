# leaves directive comments at the top of the source

Each source's first statement moves while the source still uses it. A comment that a tool reads for the whole file (`/*! … */`, `// @ts-check`, `/// <reference … />`) stays with the source, and the other comments directly above the declaration go with it.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```

```ts src/bang.ts
/*! keep */
export const bang = 1;

export const used = bang;
```

```ts src/check.ts
// @ts-check
/** A checked value. */
export const checked = 1;

export const used = checked;
```

```ts src/reference.ts
/// <reference lib="dom" />
export const referenced = 1;

export const used = referenced;
```

```ts src/section.ts
// Licence

// First line
// Second line
/** A documented value. */
export const documented = 1;

export const used = documented;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/bang.ts", "symbolName": "bang", "destFile": "src/new/bang.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/check.ts", "symbolName": "checked", "destFile": "src/new/check.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/reference.ts", "symbolName": "referenced", "destFile": "src/new/reference.ts"}'
```

```sh
weaver move-symbol '{"sourceFile": "src/section.ts", "symbolName": "documented", "destFile": "src/new/section.ts"}'
```

## Then

```ts src/bang.ts
/*! keep */
import { bang } from "./new/bang";

export const used = bang;
```

```ts src/check.ts
// @ts-check
import { checked } from "./new/check";

export const used = checked;
```

```ts src/new/bang.ts
export const bang = 1;
```

```ts src/new/check.ts
/** A checked value. */
export const checked = 1;
```

```ts src/new/reference.ts
export const referenced = 1;
```

```ts src/new/section.ts
// First line
// Second line
/** A documented value. */
export const documented = 1;
```

```ts src/reference.ts
/// <reference lib="dom" />
import { referenced } from "./new/reference";

export const used = referenced;
```

```ts src/section.ts
// Licence

import { documented } from "./new/section";

export const used = documented;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "module": "esnext", "moduleResolution": "bundler" },
  "include": ["src/**/*.ts"]
}
```
