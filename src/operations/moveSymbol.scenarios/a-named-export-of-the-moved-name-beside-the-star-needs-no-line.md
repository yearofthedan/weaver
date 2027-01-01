# a named export of the moved name needs no line

`src/index.ts` stars the source and also exports the name `moved` from another module under an alias. The alias is an export of the name in its own right, so the barrel exports `moved` whatever the star does, and nothing is added.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = 1;

export const kept = 2;
```

```ts src/c.ts
export const other = 3;
```

```ts src/index.ts
export { other as moved } from "./c";
export * from "./a";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": ["src/a.ts", "src/b.ts"],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const kept = 2;
```

```ts src/b.ts
export const moved = 1;
```

```ts src/c.ts
export const other = 3;
```

```ts src/index.ts
export { other as moved } from "./c";
export * from "./a";
```

```ts src/main.ts
import { moved } from "./index";

export const total = moved;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
