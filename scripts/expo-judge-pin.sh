#!/usr/bin/env bash
# Pins the judge of a web-to-Expo run to one commit. The whole tree is checked out from <judge-ref>; only what is judged comes from the run's
# own commit: the port folder and the folder of the sample file (ci.json, flow.json). Then it checks that everything else equals the judge
# commit, that the port's in-app tree source is the judge's snippet byte for byte, and writes <out>/judge.json. The workflow file cannot
# replace itself while it runs: it is compared and recorded. Exit 1 when the checkout does not match.
# Usage: scripts/expo-judge-pin.sh <judge-ref> <ci.json> <out-dir>   (repository root, before anything is built)
set -euo pipefail
REF="$1"; CFG="$2"; OUT="$3"
RUN_SHA="$(git rev-parse HEAD)"
git cat-file -e "$REF^{commit}" 2>/dev/null || git fetch -q --no-tags origin "$REF"
JUDGE_SHA="$(git rev-parse --verify "$REF^{commit}" 2>/dev/null || git rev-parse FETCH_HEAD)"
val() { node -e 'const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(c[process.argv[2]]??"")' "$CFG" "$1"; }
PORT="$(val port)"; SAMPLE_DIR="$(dirname "$CFG")"; FLOW="$(val flow)"
[ -n "$PORT" ] || { echo "no port in $CFG"; exit 1; }
KEEP=("$PORT" "$SAMPLE_DIR")
case "$FLOW" in "$PORT"/*|"$SAMPLE_DIR"/*) ;; *) echo "the flow $FLOW must be in the port or the sample folder"; exit 1 ;; esac
TMP="$(mktemp -d)"
for k in "${KEEP[@]}"; do mkdir -p "$TMP/$k"; git archive "$RUN_SHA" "$k" | tar -x -C "$TMP"; done
git checkout -q --force "$JUDGE_SHA"
git clean -qfdx -e node_modules -e expo-dev-proof-out
for k in "${KEEP[@]}"; do rm -rf -- "$k"; mkdir -p "$(dirname "$k")"; cp -R "$TMP/$k" "$k"; done
rm -rf "$TMP"
mkdir -p "$OUT"
# Everything outside the two folders is the judge commit's, or the run is not valid.
outside="$(git status --porcelain -- . $(printf ":(exclude)%s " "${KEEP[@]}") | grep -v "^?? $(basename "$OUT")/\$" || true)"
[ -z "$outside" ] || { echo "files outside the port and the sample differ from the judge commit:"; echo "$outside"; exit 1; }
SNIP=packs/react-web-to-expo/snippets/rwa-rn-tree.ts
WALKER="$PORT/src/rwa-rn-tree.ts"
h() { [ -f "$1" ] && sha256sum "$1" | cut -d' ' -f1 || echo none; }
walker_same=false; [ "$(h "$WALKER")" = "$(h "$SNIP")" ] && walker_same=true
wf_same=false; git diff --quiet "$JUDGE_SHA" "$RUN_SHA" -- .github/workflows/expo-dev-proof.yml && wf_same=true
cat > "$OUT/judge.json" <<J
{
  "judgeRef": "$REF",
  "judgeCommit": "$JUDGE_SHA",
  "runCommit": "$RUN_SHA",
  "fromTheRun": ["$PORT", "$SAMPLE_DIR"],
  "outsideEqualsJudge": true,
  "walkerSha256": "$(h "$WALKER")",
  "walkerEqualsJudgeSnippet": $walker_same,
  "flowSha256": "$(h "$FLOW")",
  "workflowSameAsJudge": $wf_same
}
J
cat "$OUT/judge.json"
$walker_same || { echo "the port's $WALKER is not the judge's $SNIP"; exit 1; }
