# no match returns an empty list

## Given

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

## When

```sh
weaver search-text '{"pattern": "zzz_does_not_exist_zzz"}'
```

## Then

```json
{
  "status": "success",
  "matches": [],
  "truncated": false,
  "filesSkipped": []
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```
