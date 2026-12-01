# removes the export keyword when only the declaring file uses the symbol

A call from inside the declaring file is not a reason to keep the symbol exported, so the
local call must survive untouched while the keyword goes.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/a.ts
export function foo() {
  return 1;
}

const local = foo();
```

## When

```sh
weaver set-export '{"file": "src/a.ts", "symbolName": "foo", "exported": false}'
```

## Then

```json
{
  "status": "success",
  "typeErrors": "none",
  "filesModified": ["src/a.ts"],
  "filesSkipped": [],
  "symbolName": "foo"
}
```

```ts src/a.ts
function foo() {
  return 1;
}

const local = foo();
```

Unchanged: tsconfig.json
