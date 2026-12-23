# an exclude glob applies after the glob

The glob picks the markdown files and the exclude glob then removes the archive, so only guide.md is searched.

## Given

```md docs/archive/old.md
foo
```

```md docs/guide.md
foo
```

```ts src/a.ts
foo
```

## When

```sh
weaver search-text '{"pattern": "foo", "glob": "**/*.md", "excludeGlob": "docs/archive/**"}'
```

## Then

```json
{
  "status": "success",
  "matches": [
    {
      "file": "docs/guide.md",
      "line": 1,
      "col": 1,
      "matchText": "foo"
    }
  ],
  "truncated": false,
  "filesSkipped": []
}
```

```md docs/archive/old.md
foo
```

```md docs/guide.md
foo
```

```ts src/a.ts
foo
```
