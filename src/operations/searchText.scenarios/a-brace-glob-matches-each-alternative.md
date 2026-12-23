# a brace glob matches each alternative

## Given

```ts src/app.ts
const MARKER = 1;
```

```md docs/guide.md
# MARKER
```

```css src/styles.css
/* MARKER */
```

## When

```sh
weaver search-text '{"pattern": "MARKER", "glob": "**/*.{ts,md}"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "docs/guide.md",
      "line": 1,
      "col": 3,
      "matchText": "MARKER"
    },
    {
      "file": "src/app.ts",
      "line": 1,
      "col": 7,
      "matchText": "MARKER"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```md docs/guide.md
# MARKER
```

```ts src/app.ts
const MARKER = 1;
```

```css src/styles.css
/* MARKER */
```
