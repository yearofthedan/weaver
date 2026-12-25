# checks the referenced config rather than the solution file

The root `tsconfig.json` lists no files of its own and only points at `tsconfig.app.json`, which
turns `strict` off. The written file belongs to the referenced project, so the check runs under
its options and the untyped parameter is not an error.

## Given

```json tsconfig.json
{
  "files": [],
  "references": [{ "path": "./tsconfig.app.json" }]
}
```

```json tsconfig.app.json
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

```ts src/a.ts
export function greet(name) {
  return `Hello, ${name}`;
}
```

## When

```sh
weaver rename '{"file": "src/a.ts", "line": 1, "col": 17, "newName": "greetPerson"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [
    "src/a.ts"
  ],
  "filesSkipped": [],
  "symbolName": "greet",
  "newName": "greetPerson",
  "locationCount": 1,
  "nameMatches": [],
  "typeErrors": "none"
}
```

```ts src/a.ts
export function greetPerson(name) {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "files": [],
  "references": [{ "path": "./tsconfig.app.json" }]
}
```

```json tsconfig.app.json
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
