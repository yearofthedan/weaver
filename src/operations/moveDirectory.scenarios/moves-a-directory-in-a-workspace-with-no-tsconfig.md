# moves a directory in a workspace with no tsconfig

## Given

```svg assets/logo.svg
<svg/>
```

```css assets/style.css
body { margin: 0; }
```

## When

```sh
weaver move-directory '{"oldPath": "assets", "newPath": "public"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "public/logo.svg",
    "public/style.css"
  ],
  "filesModified": [
    "public/logo.svg",
    "public/style.css"
  ],
  "filesSkipped": [],
  "oldPath": "assets",
  "newPath": "public",
  "typeErrors": "none"
}
```

```svg public/logo.svg
<svg/>
```

```css public/style.css
body { margin: 0; }
```
