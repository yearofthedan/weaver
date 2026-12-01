# renames against the text on disk after an unchecked write moved the symbol's line

The middle step opts out of the post-write type check, which is the only thing that refreshes
ts-morph's cached copy of the file. The rename that follows names the symbol's true on-disk
position, so its edits must land on `greet`.

## Given

an exported function at src/lib.ts, called twice from src/a.ts

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
export function greet(name: string): string {
  return `hi ${name}`;
}
```

```ts src/a.ts
import { greet } from "./lib";

console.log(greet("one"));
console.log(greet("two"));
```

## When

```sh
weaver find-references '{"file": "src/lib.ts", "line": 1, "col": 17}'
```

```sh
weaver replace-text '{"pattern": "export function", "replacement": "// banner\nexport function", "checkTypeErrors": false}'
```

```sh
weaver rename '{"file": "src/lib.ts", "line": 2, "col": 17, "newName": "salute"}'
```

## Then

```ts src/a.ts
import { salute } from "./lib";

console.log(salute("one"));
console.log(salute("two"));
```

```ts src/lib.ts
// banner
export function salute(name: string): string {
  return `hi ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
