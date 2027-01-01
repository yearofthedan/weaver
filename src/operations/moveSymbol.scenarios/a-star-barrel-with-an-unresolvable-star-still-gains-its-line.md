# a star barrel with an unresolvable star still gains its line

`src/index.ts` stars a module that does not exist beside its star of the source. The walk skips the specifier it cannot resolve rather than failing, so the barrel still gains its line, and the response reports the pre-existing TS2307.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export const moved = "a";
```

```ts src/index.ts
export * from "./missing";
export * from "./a";
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "moved", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "src/a.ts",
    "src/b.ts",
    "src/index.ts"
  ],
  "filesSkipped": [],
  "symbolName": "moved",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": [
    {
      "file": "src/index.ts",
      "line": 1,
      "col": 15,
      "code": 2307,
      "message": "Cannot find module './missing' or its corresponding type declarations."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts src/a.ts
export {};
```

```ts src/b.ts
export const moved = "a";
```

```ts src/index.ts
export * from "./missing";
export * from "./a";
export { moved } from "./b";
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
