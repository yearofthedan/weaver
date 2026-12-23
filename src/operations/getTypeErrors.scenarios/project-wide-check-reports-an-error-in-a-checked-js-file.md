# a project-wide check reports an error in a .js file that allowJs and checkJs put in the program

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "allowJs": true, "checkJs": true },
  "include": ["src", "jest.config.js"]
}
```

```ts src/main.ts
export const value: number = 1;
```

```js jest.config.js
const bad = 5;
bad.toUpperCase();
```

## When

```sh
weaver get-type-errors '{}'
```

## Then

```json
{
  "status": "success",
  "diagnostics": [
    {
      "file": "jest.config.js",
      "line": 2,
      "col": 5,
      "code": 2339,
      "message": "Property 'toUpperCase' does not exist on type '5'."
    }
  ],
  "errorCount": 1,
  "truncated": false,
  "checked": {
    "files": 2,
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
const bad = 5;
bad.toUpperCase();
```

```ts src/main.ts
export const value: number = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true, "allowJs": true, "checkJs": true },
  "include": ["src", "jest.config.js"]
}
```
