# deletes a file nothing imports and leaves the rest alone

## Given

an isolated file beside a module, and a file that imports and re-exports that module

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/isolated.ts
export const x = 1;
```

```ts src/other.ts
export const y = 2;
```

```ts src/consumer.ts
import { y } from "./other";
export { y as w } from "./other";
export const z = y;
```

## When

```sh
weaver delete-file '{"file": "src/isolated.ts"}'
```

## Then

```json
{
  "status": "success",
  "deletedFile": "src/isolated.ts",
  "filesModified": [],
  "filesSkipped": [],
  "importRefsRemoved": 0
}
```

```ts src/consumer.ts
import { y } from "./other";
export { y as w } from "./other";
export const z = y;
```

```ts src/other.ts
export const y = 2;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
