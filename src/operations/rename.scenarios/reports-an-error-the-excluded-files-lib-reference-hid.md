# reports an error the excluded file's lib reference used to hide

`test/leak.ts` is outside the config's `include` but holds a `/// <reference lib="dom" />`. While
every workspace file was a root of one program, that reference put DOM types in scope for
`src/a.ts` too and hid the missing-`document` error; now the program is the config's own, so the
error the rename leaves behind is reported.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true,
    "lib": ["ES2022"]
  },
  "include": ["src/**/*.ts"]
}
```

```ts test/leak.ts
/// <reference lib="dom" />

export const marker = 1;
```

```ts src/a.ts
export function pageTitle(): string {
  return document.title;
}
```

## When

```sh
weaver rename '{"file": "src/a.ts", "line": 1, "col": 17, "newName": "currentTitle"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/a.ts"
  ],
  "filesSkipped": [],
  "symbolName": "pageTitle",
  "newName": "currentTitle",
  "locationCount": 1,
  "nameMatches": [],
  "typeErrors": [
    {
      "file": "src/a.ts",
      "line": 2,
      "col": 10,
      "code": 2584,
      "message": "Cannot find name 'document'. Do you need to change your target library? Try changing the 'lib' compiler option to include 'dom'."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/a.ts
export function currentTitle(): string {
  return document.title;
}
```

```ts test/leak.ts
/// <reference lib="dom" />

export const marker = 1;
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true,
    "lib": ["ES2022"]
  },
  "include": ["src/**/*.ts"]
}
```
