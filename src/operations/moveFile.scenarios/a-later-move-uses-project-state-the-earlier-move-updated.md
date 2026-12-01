# a later move uses project state the earlier move updated

The daemon keeps one compiler across calls, so the second move must see that the first one
relocated its dependency. A project still holding the old src/utils.ts computes edit offsets
against text that no longer matches disk, splicing the import into nonsense like
../src/utilsutils.

checkTypeErrors is off deliberately. Collecting diagnostics reloads every modified file,
which repairs an incoherent project as a side effect and hides this class of fault; with it
off, the move has to keep its own state straight.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```ts src/main.ts
import { greetUser } from "./utils";

console.log(greetUser("World"));
```

## When

```sh
weaver move-file '{"oldPath": "src/utils.ts", "newPath": "lib/utils.ts", "checkTypeErrors": false}'
```

```sh
weaver move-file '{"oldPath": "src/main.ts", "newPath": "dist/main.ts", "checkTypeErrors": false}'
```

## Then

```ts dist/main.ts
import { greetUser } from "../lib/utils";

console.log(greetUser("World"));
```

```ts lib/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
