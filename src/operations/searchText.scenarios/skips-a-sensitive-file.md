# skips a sensitive file

.env holds the pattern, so a match in it would mean the sensitive-file guard was bypassed. It is left out silently, not reported as skipped.

## Given

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```

```text .env
greetUser=secret
```

## When

```sh
weaver search-text '{"pattern": "greetUser"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "src/utils.ts",
      "line": 1,
      "col": 17,
      "matchText": "greetUser"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```env .env
greetUser=secret
```

```ts src/utils.ts
export function greetUser(name: string): string {
  return `Hello, ${name}`;
}
```
