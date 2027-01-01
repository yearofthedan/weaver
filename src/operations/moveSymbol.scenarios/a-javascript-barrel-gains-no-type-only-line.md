# a JavaScript barrel gains no type-only line

`src/index.js` is JavaScript, so `export type { S } from` is a syntax error there and Node refuses to load the file. The line is left out and the barrel keeps its star. The source still gains `export {};`, since the star keeps it reachable.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export interface S {
  x: number;
}
```

```js src/index.js
export * from "./a.js";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "S", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": ["src/a.ts", "src/b.ts"],
  "filesSkipped": [],
  "symbolName": "S",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export {};
```

```ts src/b.ts
export interface S {
  x: number;
}
```

```js src/index.js
export * from "./a.js";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
