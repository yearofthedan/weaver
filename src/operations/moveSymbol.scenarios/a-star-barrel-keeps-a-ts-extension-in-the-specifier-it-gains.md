# a star barrel keeps a ts extension in the specifier it gains

`src/index.mts` writes its specifier as `./a.mts`, the extension `allowImportingTsExtensions` allows, so the line it gains names the destination with the same kind of ending.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true
  },
  "include": ["src/**/*.mts"]
}
```

```ts src/a.mts
export const first = 1;

export const second = 2;
```

```ts src/index.mts
export * from "./a.mts";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.mts", "symbolName": "first", "destFile": "src/b.mts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.mts",
    "src/b.mts",
    "src/index.mts"
  ],
  "filesSkipped": [],
  "symbolName": "first",
  "sourceFile": "src/a.mts",
  "destFile": "src/b.mts",
  "typeErrors": "none"
}
```

```ts src/a.mts
export const second = 2;
```

```ts src/b.mts
export const first = 1;
```

```ts src/index.mts
export * from "./a.mts";
export { first } from "./b.mts";
```

```json tsconfig.json
{
  "compilerOptions": {
    "module": "nodenext",
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true
  },
  "include": ["src/**/*.mts"]
}
```
