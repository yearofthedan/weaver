# a brace glob matches each alternative

## Given

```ts src/app.ts
const MARKER = 1;
```

```js src/app.js
const MARKER = 2;
```

```md src/app.md
MARKER
```

## When

```sh
weaver replace-text '{"pattern": "MARKER", "replacement": "REPLACED", "glob": "**/*.{ts,js}"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/app.js",
    "src/app.ts"
  ],
  "filesSkipped": [],
  "replacementCount": 2,
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/app.ts"
  ]
}
```

```js src/app.js
const REPLACED = 2;
```

```md src/app.md
MARKER
```

```ts src/app.ts
const REPLACED = 1;
```
