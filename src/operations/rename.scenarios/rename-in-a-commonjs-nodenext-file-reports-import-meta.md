# renaming a symbol in a CommonJS NodeNext file still reports import.meta in the post-write check

## Given

a package.json with no "type" field, a NodeNext tsconfig, and one file that uses
import.meta — the file resolves as CommonJS, so import.meta stays an error

```json package.json
{ "name": "meta-project" }
```

```json tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

```ts src/main.ts
export const metaValue = import.meta;
```

## When

```sh
weaver rename '{"file": "src/main.ts", "line": 1, "col": 14, "newName": "renamedMeta"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "metaValue",
  "newName": "renamedMeta",
  "locationCount": 1,
  "nameMatches": [],
  "typeErrors": [
    {
      "file": "src/main.ts",
      "line": 1,
      "col": 28,
      "code": 1470,
      "message": "The 'import.meta' meta-property is not allowed in files which will build into CommonJS output."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```json package.json
{ "name": "meta-project" }
```

```ts src/main.ts
export const renamedMeta = import.meta;
```

```json tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```
