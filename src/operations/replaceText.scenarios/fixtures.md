# a-marker-file

a tsconfig and one source file holding a literal MARKER at line 1, col 15

```json tsconfig.json
{
  "compilerOptions": { "strict": true },
  "include": ["src/**/*.ts"]
}
```

```ts src/lib.ts
const value = MARKER;
```

# a-ts-only-project-scoping-to-src-with-an-out-of-program-marker-file

A tsconfig scoping to src, and a file under dist/ holding a literal MARKER at line 1, col 26. dist/ is outside the tsconfig's include, so the post-write check has to add the file to its program on demand.

```json tsconfig.json
{
  "compilerOptions": {
    "strict": true,
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "preserve",
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

```ts dist/gen.ts
export const n: number = MARKER;
```
