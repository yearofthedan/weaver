# Internals: replace-text

User-facing reference: [docs/commands/replace-text.md](../commands/replace-text.md).

## How it works

```
tool call
  │
  ▼ dispatcher (src/adapters/daemon/server/dispatcher.ts)
  ▼ replaceText() (src/operations/replaceText.ts)
  │
  ├─ Pattern mode
  │     validate pattern with safe-regex2 (same ReDoS protection as searchText)
  │     discover files: walkWorkspaceFiles() → glob filter, then excludeGlob filter
  │     per file: skip if outside scope.contains or if scope.isSensitive
  │     readTextFile() (src/operations/read-text-file.ts) returns the text, or null to skip the file
  │     apply regex replace-all; write unless the result holds an unpaired surrogate
  │
  └─ Surgical mode
        resolve each edit's `file` against the workspace root (absolute paths pass through)
        check every file against scope.contains and scope.isSensitive
        per file, in memory: read the bytes, reject them if not UTF-8, then apply the edits
          last to first, checking each oldText; reject a result holding an unpaired surrogate
        any rejection throws before the first write
        write the changed files one by one
  │
  ▼ dispatcher appends type errors for filesModified (unless checkTypeErrors: false)
  ▼ result { status, filesModified, filesSkipped, replacementCount, typeErrors }
```

## Technical decisions

**Why two modes in one tool instead of separate tools?**
Both modes serve the same user intent (change text in files) and share security enforcement, file I/O, and post-write type checking. Splitting them would duplicate the interface surface and force agents to learn two tools for one concept.

**Why does surgical mode fail atomically instead of skipping bad edits?**
Surgical edits are precise — the caller knows exactly what should change. A mismatch means the caller's model of the file is wrong, and applying other edits from that same model is likely to produce corrupt output. Failing fast is safer than partial application. The guarantee covers validation only: a write that fails after the writes begin leaves earlier files written.

**Why `oldText` verification instead of just position-based replacement?**
Position-only edits are brittle — if the file changed between `searchText` and `replaceText` (e.g. another operation ran), the position may now point at different text. `oldText` verification catches this drift and fails with a clear error rather than silently corrupting the file.

**Why do the bytes decide whether a file is editable?**
`Buffer.toString("utf8")` replaces every byte it cannot decode with U+FFFD, so a file decoded that way and written back loses them. A file is edited only when `isUtf8` accepts its bytes, because valid UTF-8 decodes and encodes back to the same bytes. Looking for U+FFFD in the decoded text instead would refuse a valid file that contains the character. The null-byte window is read as bytes too, the same first 512 bytes `search-text` looks at.

**Why refuse an unpaired surrogate?**
UTF-16 stores a character such as an emoji in two code units, and `.` matches one of them, so a replacement can leave the other half behind. UTF-8 cannot encode half a character, and Node writes U+FFFD in its place.

**Why apply surgical edits last-to-first within a file?**
Applying an edit shifts every offset after it. Applying the last edit first keeps all earlier offsets valid for subsequent edits in the same file.

**Why is `edits[].file` declared as a nested path param?**
Path params live in one declaration per operation (`pathParams` in `OPERATION_SPECS`), and every consumer reads that declaration: the CLI and the scenario runner resolve the paths it names, and the dispatcher validates them. `edits[].file` names a key inside an array, so the declaration carries that shape — `"edits[].file"` — and each element's `file` is resolved and validated like any other path.
