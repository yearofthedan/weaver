# refuses a catastrophic backtracking pattern

## Given

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

## When

```sh
weaver search-text '{"pattern": "(a+)+$"}'
```

## Then

```json
{
  "status": "error",
  "error": "REDOS",
  "message": "Pattern rejected: potential ReDoS (catastrophic backtracking): (a+)+$"
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```
