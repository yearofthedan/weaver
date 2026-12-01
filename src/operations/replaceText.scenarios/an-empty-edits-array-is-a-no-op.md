# an empty edits array is a no-op

## Given

Extends: a-marker-file

## When

```sh
weaver replace-text '{"edits": []}'
```

## Then

```json
{
  "status": "success",
  "filesModified": [],
  "replacementCount": 0
}
```

Unchanged: tsconfig.json, src/lib.ts
