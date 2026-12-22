# refuses to delete a sensitive file, leaving it in place

`.env.ts` has a source extension, so the dispatcher passes it to the operation, and its `.env` name makes the operation refuse it before any importer is touched.

## Given

a .env.ts file and a file that imports it

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/.env.ts
export const SECRET = "abc";
```

```ts src/lib.ts
import { SECRET } from "./.env";
export const x = SECRET;
```

## When

```sh
weaver delete-file '{"file": "src/.env.ts"}'
```

## Then

```json
{
  "status": "error",
  "error": "SENSITIVE_FILE",
  "message": "Refusing to delete sensitive file: src/.env.ts"
}
```

```ts src/.env.ts
export const SECRET = "abc";
```

```ts src/lib.ts
import { SECRET } from "./.env";
export const x = SECRET;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
