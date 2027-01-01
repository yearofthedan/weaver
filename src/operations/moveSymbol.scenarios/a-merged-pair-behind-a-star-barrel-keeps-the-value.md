# a merged pair behind a star barrel keeps the value

`src/a.ts` declares `Foo` twice, as an interface and as a const. The move takes the interface, the first declaration, and leaves the const, so the source still exports the name and `src/index.ts` gains no line: a line re-exporting the moved interface would shadow the const the importer reads as a value. That the move splits one name across two files is a known bug queued in `docs/handoff.md`; this case pins only that the barrel is left alone.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export interface Foo {
  kind: "I";
}

export const Foo = { kind: "A" as const };
```

```ts src/index.ts
export * from "./a";
```

```ts src/main.ts
import { Foo } from "./index";

export const pinned: "A" = Foo.kind;
```

## When

```sh
weaver move-symbol '{"sourceFile": "src/a.ts", "symbolName": "Foo", "destFile": "src/b.ts"}'
```

## Then

```json
{
  "status": "success",
  "filesModified": ["src/a.ts", "src/b.ts"],
  "filesSkipped": [],
  "symbolName": "Foo",
  "sourceFile": "src/a.ts",
  "destFile": "src/b.ts",
  "typeErrors": "none"
}
```

```ts src/a.ts
export const Foo = { kind: "A" as const };
```

```ts src/b.ts
export interface Foo {
  kind: "I";
}
```

```ts src/index.ts
export * from "./a";
```

```ts src/main.ts
import { Foo } from "./index";

export const pinned: "A" = Foo.kind;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
