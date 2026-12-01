# renaming a symbol in an ESM NodeNext file leaves the post-write check clean of import.meta errors

## Given

An ESM package (package.json "type": "module") under module/moduleResolution NodeNext,
whose only file uses import.meta.

```json package.json
{ "name": "meta-project", "type": "module" }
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
  "status": "success",
  "filesModified": [
    "src/main.ts"
  ],
  "filesSkipped": [],
  "symbolName": "metaValue",
  "newName": "renamedMeta",
  "locationCount": 1,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```json package.json
{ "name": "meta-project", "type": "module" }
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
