#!/usr/bin/env bash
# workaround: macOS ships bash 3.2, so this avoids a heredoc inside $( ), arrays and ${x^^}; remove when the hooks may require bash 4.
set -uo pipefail

MSG_FILE="${1:-}"
REPO=$(git rev-parse --show-toplevel 2>/dev/null)
[ -n "$REPO" ] || exit 0

PHRASES="$REPO/docs/communication-phrases.txt"

[ -n "$MSG_FILE" ] && [ -f "$MSG_FILE" ] || exit 0

cd "$REPO" || exit 0

SUBJECT=$(git stripspace --strip-comments < "$MSG_FILE" | head -1)

TMP=$(mktemp -d "${TMPDIR:-/tmp}/commit-review.XXXXXX") || {
  echo "commit review: could not create a temp dir under ${TMPDIR:-/tmp}" >&2
  exit 1
}
trap 'rm -rf "$TMP"' EXIT

if [ -f "$PHRASES" ]; then
  git diff --cached -U0 | awk '
    /^\+\+\+ / {
      path = substr($0, 7)
      sub(/^b\//, "", path)
      next
    }
    /^@@ / {
      match($0, /\+[0-9]+/)
      lineno = substr($0, RSTART + 1, RLENGTH - 1) + 0
      next
    }
    /^\+/ && !/^\+\+\+/ {
      text = substr($0, 2)
      body = text; sub(/^[ \t]*/, "", body)
      if (path ~ /\.(md|mdx|txt)$/ || body ~ /^(\/\/|\/\*|\*|#|<!--)/)
        print path "\t" lineno "\t" text
      lineno++
      next
    }
    /^-/ { next }   # a removed line never advances the new-file counter
  ' > "$TMP/added"

  awk -F'\t' '{ n[$1] = n[$1] "," $2 } END { for (p in n) print p "\t" n[p] "," }' \
    "$TMP/added" > "$TMP/nums"

  : > "$TMP/scan"
  while IFS="$(printf '\t')" read -r path nums; do
    case "$path" in
      docs/communication-phrases.txt) continue ;;   # the list names its own patterns
      *.md|*.mdx|*.txt) markdown=1 ;;
      *) markdown=0 ;;
    esac
    git show ":$path" 2>/dev/null | awk -v p="$path" -v nums="$nums" -v md="$markdown" '
      { n++ }
      md == 1 && /^[ \t]*(```|~~~)/ { fence = !fence; next }
      fence { next }
      {
        if (index(nums, "," n ",") == 0) next
        s = $0
        gsub(/`[^`]*`/, "", s)
        gsub(/"[^"]*"/, "", s)
        print p "\t" n "\t" s
      }
    ' >> "$TMP/scan"
  done < "$TMP/nums"

  printf 'subject\t0\t%s\n' "$SUBJECT" | awk '
    { gsub(/`[^`]*`/, ""); gsub(/"[^"]*"/, ""); print }
  ' >> "$TMP/scan"

  FINDINGS=$(awk -F'\t' '
    FILENAME == pf {
      if ($0 ~ /^#/ || $0 ~ /^[ \t]*$/) next
      pat[++np] = $1
      lbl[np] = $2
      next
    }
    {
      text = tolower($3)
      for (i = 1; i <= np; i++) {
        needle = tolower(pat[i])
        pos = 1
        while ((off = index(substr(text, pos), needle)) > 0) {
          at = pos + off - 1
          before = (at == 1) ? " " : substr(text, at - 1, 1)
          end = at + length(needle)
          after = (end > length(text)) ? " " : substr(text, end, 1)
          if (before !~ /[[:alnum:]]/ && after !~ /[[:alnum:]]/) {
            where = ($1 == "subject") ? "subject" : $1 ":" $2
            print where " - \"" pat[i] "\" - " lbl[i]
            break
          }
          pos = at + 1
        }
      }
    }
  ' pf="$PHRASES" "$PHRASES" "$TMP/scan")

  if [ -n "$FINDINGS" ]; then
    printf '\nBanned phrases in committed prose:\n\n%s\n\nReword them. If the use is legitimate, quote the phrase (inline code or quotation marks) so it reads as a mention, or drop the pattern from docs/communication-phrases.txt.\n' "$FINDINGS" >&2
    exit 1
  fi
else
  echo "commit phrase check skipped: docs/communication-phrases.txt is missing" >&2
fi
