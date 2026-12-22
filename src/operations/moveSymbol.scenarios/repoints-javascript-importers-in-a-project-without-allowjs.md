# repoints JavaScript importers in a project without allowJs

The compiler leaves `.js` and `.jsx` files out of a project that does not set `allowJs`, but they still import the source.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const first = 1;
```

```js src/main.js
import { first } from "./a.js";

console.log(first);
```

```jsx src/view.jsx
export { first } from "./a.js";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "first", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts",
    "src/b.ts",
    "src/view.jsx",
    "src/main.js"
  ],
  "filesSkipped": [],
  "symbolName": "first",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
```

```ts src/b.ts
export const first = 1;
```

```js src/main.js
import { first } from "./b.js";

console.log(first);
```

```jsx src/view.jsx
export { first } from "./b.js";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
