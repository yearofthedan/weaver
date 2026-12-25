# prefers the config that names the file over one that reaches it

`src/main.ts` imports `../test/helper`, so `tsconfig.json`'s program holds the helper through that
import; `tsconfig.test.json` names it outright and turns `strict` off. A config that lists the file
wins over one that merely reaches it, so the helper's untyped parameter is not an error.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```

```json tsconfig.test.json
{
  "compilerOptions": {
    "strict": false,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```

```ts src/main.ts
import { helper } from "../test/helper";

export const value = helper("World");
```

```ts test/helper.ts
export function helper(name) {
  return `Hi, ${name}`;
}
```

## When

```sh
weaver rename '{"file": "test/helper.ts", "line": 1, "col": 17, "newName": "render"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "test/helper.ts",
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "helper",
  "newName": "render",
  "locationCount": 3,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```ts test/helper.ts
export function render(name) {
  return `Hi, ${name}`;
}
```

```ts src/main.ts
import { render } from "../test/helper";

export const value = render("World");
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```

```json tsconfig.test.json
{
  "compilerOptions": {
    "strict": false,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts", "test/**/*.ts"]
}
```
