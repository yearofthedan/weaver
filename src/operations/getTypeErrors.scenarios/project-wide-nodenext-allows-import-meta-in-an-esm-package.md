# a project-wide check under NodeNext does not report import.meta as an error in an ESM package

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

```json package.json
{ "name": "meta-project", "type": "module" }
```

```ts src/main.ts
export const metaValue = import.meta;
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
