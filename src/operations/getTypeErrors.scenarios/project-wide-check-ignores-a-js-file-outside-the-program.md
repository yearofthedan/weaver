# a project-wide check reports nothing for a .js file the program excludes

A config file at the root is not in a tsconfig without `allowJs`, so its contents are never
type checked.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```

```ts src/main.ts
export const value: number = 1;
```

```js jest.config.js
module.exports = { testEnvironment: 'node' };
```

## When

```sh
weaver get-type-errors '{}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [],
  "errorCount": 0,
  "truncated": false,
  "checked": {
    "files": 1,
    "tsconfig": "tsconfig.json"
  },
  "unchecked": {
    "files": 0,
    "reason": "outside tsconfig.json",
    "otherConfigs": []
  }
}
```

```js jest.config.js
module.exports = { testEnvironment: 'node' };
```

```ts src/main.ts
export const value: number = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src"]
}
```
