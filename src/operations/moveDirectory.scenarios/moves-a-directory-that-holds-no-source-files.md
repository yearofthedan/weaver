# moves a directory that holds no source files

Nothing in the project imports an SVG or a stylesheet, so no file is rewritten.

## Given

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/app.ts
export const app = 1;
```

```svg assets/logo.svg
<svg/>
```

```css assets/style.css
body { margin: 0; }
```

## When

```sh
weaver move-directory '{"oldPath": "assets", "newPath": "public/static"}'
```

## Then

```json
{
  "status": "success",
  "filesMoved": [
    "public/static/logo.svg",
    "public/static/style.css"
  ],
  "filesModified": [
    "public/static/logo.svg",
    "public/static/style.css"
  ],
  "filesSkipped": [],
  "oldPath": "assets",
  "newPath": "public/static",
  "typeErrors": "none"
}
```

```svg public/static/logo.svg
<svg/>
```

```css public/static/style.css
body { margin: 0; }
```

```ts src/app.ts
export const app = 1;
```

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```
