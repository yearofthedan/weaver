# checks a file named only by a bare tsconfig

`tsconfig.json` declares nothing but `compilerOptions`, so it takes in every TypeScript file in
the folder; `tsconfig.build.json` beside it covers only `src`. `tools/cli.ts` is named by the bare
config alone, so the check must still run under its `strict` and report the untyped parameter.

## Given

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  }
}
```

```json tsconfig.build.json
{
  "compilerOptions": {
    "strict": false,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```

```ts src/index.ts
export const index = 1;
```

```ts tools/cli.ts
export function answer(value) {
  return value;
}
```

## When

```sh
weaver rename '{"file": "tools/cli.ts", "line": 1, "col": 17, "newName": "respond"}'
```

## Then

```json
{
  "status": "warn",
  "filesModified": [
    "tools/cli.ts"
  ],
  "filesSkipped": [],
  "symbolName": "answer",
  "newName": "respond",
  "locationCount": 1,
  "nameMatches": [],
  "typeErrors": [
    {
      "file": "tools/cli.ts",
      "line": 1,
      "col": 25,
      "code": 7006,
      "message": "Parameter 'value' implicitly has an 'any' type."
    }
  ],
  "typeErrorCount": 1,
  "typeErrorsTruncated": false,
  "filesNotTypeChecked": []
}
```

```ts tools/cli.ts
export function respond(value) {
  return value;
}
```

```ts src/index.ts
export const index = 1;
```

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  }
}
```

```json tsconfig.build.json
{
  "compilerOptions": {
    "strict": false,
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```
