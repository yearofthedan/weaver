# resolves an overloaded call to the signature it matches

`format(1)` matches the number overload, so that signature alone comes back rather than every overload and the implementation.

## Given

a function with two overload signatures and its implementation, called from another file

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/format.ts
export function format(value: string): string;
export function format(value: number): string;
export function format(value: string | number): string {
  return String(value);
}
```

```ts src/main.ts
import { format } from "./format";

console.log(format(1));
```

## When

```sh
weaver get-definition '{"file": "src/main.ts", "line": 3, "col": 13}'
```

## Then

```json
{
  "status": "success",
  "symbolName": "format",
  "definitions": [
    {
      "file": "src/format.ts",
      "line": 2,
      "col": 17,
      "length": 6
    }
  ]
}
```

```ts src/format.ts
export function format(value: string): string;
export function format(value: number): string;
export function format(value: string | number): string {
  return String(value);
}
```

```ts src/main.ts
import { format } from "./format";

console.log(format(1));
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
