#!/usr/bin/env bash
set -uo pipefail

cd "$(dirname "$0")/.." || exit 1

if ! command -v gh >/dev/null 2>&1; then
  echo "gh not found — skipping cache pull; the next mutation run rebuilds from scratch."
  exit 0
fi

mkdir -p reports

fetch_artifact() {
  local artifact=$1 target=$2
  local id sha created last_error="no run in the last 10 carried this artifact"

  while read -r id sha created; do
    [ -z "$id" ] && continue

    # workaround: gh run download refuses to overwrite an existing file, so the artifact lands in a temp dir first; remove when gh gains an overwrite flag.
    local tmp
    tmp=$(mktemp -d) || return 1

    if last_error=$(gh run download "$id" --name "$artifact" --dir "$tmp" 2>&1); then
      local downloaded
      downloaded=$(find "$tmp" -type f -name '*.json' | head -1)
      if [ -n "$downloaded" ]; then
        mv -f "$downloaded" "$target"
        rm -rf "$tmp"

        local age="unknown age"
        local epoch
        epoch=$(date -j -u -f "%Y-%m-%dT%H:%M:%SZ" "$created" +%s 2>/dev/null \
                || date -u -d "$created" +%s 2>/dev/null)
        if [ -n "${epoch:-}" ]; then
          local mins=$(( ( $(date +%s) - epoch ) / 60 ))
          if (( mins < 60 )); then age="${mins}m old"; else age="$(( mins / 60 ))h old"; fi
        fi
        echo "  $target <- run $id (${sha:0:7}, $age)"
        return 0
      fi
      last_error="artifact contained no .json file"
    fi
    rm -rf "$tmp"
  done < <(gh run list --workflow quality-feedback.yml --branch main --limit 10 \
             --json databaseId,headSha,createdAt \
             --jq '.[] | "\(.databaseId) \(.headSha) \(.createdAt)"' 2>/dev/null)

  echo "  $target <- not fetched (${last_error%%$'\n'*}); it will rebuild locally."
  return 1
}

echo "Pulling Stryker incremental caches from the Quality Feedback workflow:"
fetch_artifact stryker-incremental reports/stryker-incremental.json
fetch_artifact stryker-eval-incremental reports/stryker-eval-incremental.json
exit 0
