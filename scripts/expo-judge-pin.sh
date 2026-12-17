#!/usr/bin/env bash
# Pins the judge of a web-to-Expo run to one commit: every path that decides the verdict (drivers, comparator, CLI, capture and run
# scripts, the pack's rules and snippets, the build of rwa) is checked out from <judge-sha>; the port and its sample file stay as they are in
# the checkout. Writes <out>/judge.json. The workflow file cannot replace itself while it runs, so it is compared and the result recorded.
# Usage: scripts/expo-judge-pin.sh <judge-ref> <out-dir>   (run in the repository root, before npm ci)
set -euo pipefail
REF="$1"; OUT="$2"; mkdir -p "$OUT"
RUN_SHA="$(git rev-parse HEAD)"
git cat-file -e "$REF^{commit}" 2>/dev/null || git fetch -q --no-tags origin "$REF"
JUDGE_SHA="$(git rev-parse "$REF^{commit}" 2>/dev/null || git rev-parse FETCH_HEAD)"
PATHS=(src scripts package.json package-lock.json tsconfig.json packs/react-web-to-expo/SKILL.md packs/react-web-to-expo/mappings
  packs/react-web-to-expo/checklists packs/react-web-to-expo/snippets)
WF=.github/workflows/expo-dev-proof.yml
present=()
for p in "${PATHS[@]}"; do git cat-file -e "$JUDGE_SHA:$p" 2>/dev/null && present+=("$p"); done
# a file added after the judge commit is not part of the judge either
git rm -rq --cached --ignore-unmatch "${present[@]}" >/dev/null
for p in "${present[@]}"; do rm -rf -- "$p"; done
git checkout "$JUDGE_SHA" -- "${present[@]}"
same=false; git diff --quiet "$JUDGE_SHA" "$RUN_SHA" -- "$WF" && same=true
changed="$(git diff --name-only "$JUDGE_SHA" "$RUN_SHA" -- "${present[@]}" | wc -l | tr -d ' ')"
printf '{\n  "judgeRef": "%s",\n  "judgeCommit": "%s",\n  "runCommit": "%s",\n  "pinned": [%s],\n  "filesThatDifferAtTheRunCommit": %s,\n  "workflowSameAsJudge": %s\n}\n' \
  "$REF" "$JUDGE_SHA" "$RUN_SHA" "$(printf '"%s",' "${present[@]}" | sed 's/,$//')" "$changed" "$same" > "$OUT/judge.json"
cat "$OUT/judge.json"
