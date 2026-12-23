# refuses an invalid regex

## Given

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

## When

```sh
weaver search-text '{"pattern": "[invalid"}'
```

## Then

```json
{
  "status": "error",
  "error": "PARSE_ERROR",
  "message": "Invalid regex pattern: [invalid"
}
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```
