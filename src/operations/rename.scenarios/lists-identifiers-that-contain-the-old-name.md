# lists identifiers that contain the old name without renaming them

A rename changes only references to the symbol. An identifier that merely contains the old name is
reported in `nameMatches` so the caller can decide whether it should follow, and is left as written.

## Given

a workspace with no tsconfig

```ts src/provider.ts
export class TsProvider {}
export const tsProviderDefault = new TsProvider();
```

## When

```sh
weaver rename '{"file": "src/provider.ts", "line": 1, "col": 14, "newName": "TsMorphCompiler"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/provider.ts"
  ],
  "filesSkipped": [],
  "symbolName": "TsProvider",
  "newName": "TsMorphCompiler",
  "locationCount": 2,
  "nameMatches": [
    {
      "file": "src/provider.ts",
      "line": 2,
      "col": 14,
      "name": "tsProviderDefault",
      "kind": "VariableDeclaration"
    }
  ],
  "typeErrors": [],
  "typeErrorCount": 0,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": [
    "src/provider.ts"
  ]
}
```

```ts src/provider.ts
export class TsMorphCompiler {}
export const tsProviderDefault = new TsMorphCompiler();
```
