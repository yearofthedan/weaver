# a star barrel keeps its js ending, quotes and missing semicolon

The added line copies the punctuation of the star it sits under: the `.js` ending Node resolves in a `nodenext` project, single quotes, and no semicolon.

## Given

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1
export const kept = 2
```

```ts src/index.ts
export * from './a.js'
```

```ts src/main.ts
import { moved } from './index.js'

export const total = moved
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
    "src/b.ts",
    "src/index.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 2
```

```ts src/b.ts
export const moved = 1
```

```ts src/index.ts
export * from './a.js'
export { moved } from './b.js'
```

```ts src/main.ts
import { moved } from './index.js'

export const total = moved
```

```json tsconfig.json
{
  "compilerOptions": { "module": "nodenext", "strict": true },
  "include": ["src/**/*.ts"]
}
```
