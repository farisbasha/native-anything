#!/usr/bin/env bash
# Seed seven defects, one at a time, into a copy of the React port and check that the pixel and the structural compare
# each report them. Run after gate.sh has produced <workdir>/original-captures (the Vue captures are the reference).
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(cd "${1:?workdir}" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
PORT=${PORT:-18095}
export VITE_API_HOST="http://127.0.0.1:$PORT"
device=desktop-1280
orig="$work/original-captures/$device"
ref="$orig/original-a"
mkdir -p "$work/mutants"
cat > "$work/mutants/flow.json" <<'JSON'
{ "start": "/#/", "states": [ { "name": "home" }, { "name": "article", "start": "/#/article/sample-article" } ] }
JSON

node "$here/mock-api/server.mjs" "$PORT" & mock=$!
trap 'kill $mock' EXIT
sleep 1

mutate() { # name, file, python-expression replacing text
  local name="$1" file="$2" from="$3" to="$4"
  rm -rf "$work/mutants/$name" && mkdir -p "$work/mutants/$name"
  mkdir -p "$work/mutants/$name/src-copy"
  (cd "$here/react-conduit" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$work/mutants/$name/src-copy"
  python3 - "$work/mutants/$name/src-copy/$file" "$from" "$to" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert a in s, f"pattern not found in {p}: {a}"
open(p, "w").write(s.replace(a, b, 1))
PY
  (cd "$work/mutants/$name/src-copy" && ln -s "$here/react-conduit/node_modules" node_modules && npx vite build >/dev/null)
  node "$RWA" web capture "$work/mutants/$name/src-copy/dist" --flow "$work/mutants/flow.json" --device $device --out "$work/mutants/$name/out" >/dev/null
  local s p
  s=$(node "$RWA" web compare "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --json 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || true)
  p=$(node "$RWA" web compare "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --tolerant --json 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || true)
  q=$(node "$RWA" web compare "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --noise "$orig/original-a,$orig/original-b" --json 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || true)
  printf '%s\t%s\t%s\t%s\n' "$name" "$s" "$p" "${q##*$'\n'}" | tee -a "$work/mutants/results.tsv"
}
: > "$work/mutants/results.tsv"
mutate text-changed src/components/ArticlesListNavigation.tsx "title: 'Global Feed'" "title: 'Global Feeds'"
mutate element-missing src/components/ArticlesListArticlePreview.tsx '<span>Read more...</span>' ''
mutate block-shifted src/pages/Home.tsx '<div className="banner">' '<div className="banner" style={{ marginTop: 40 }}>'
mutate colour-slightly-off public/main.css '--brand: #33aa44;' '--brand: #2ea043;'
mutate whitespace-lost src/components/ArticleDetailMeta.tsx "{\` \${article.favorited ? 'Unfavorite' : 'Favorite'} Article \`}" "{\`\${article.favorited ? 'Unfavorite' : 'Favorite'} Article \`}"
# Same words, same spaces, but different text nodes than the Vue original: the two causes of the 4 px the first port had on
# the article state (a counter written `({n})` is three nodes in JSX, one in Vue; a link's condensed spaces sit inside its text).
mutate text-node-split-counter src/components/ArticleDetailMeta.tsx "{\`(\${article.favoritesCount})\`}" "({article.favoritesCount})"
mutate text-node-split-link src/components/ArticleDetailCommentsForm.tsx $'<AppLink name="login">{\' Sign in \'}</AppLink>\n        {\' or \'}\n        <AppLink name="register">{\' sign up \'}</AppLink>\n        {\' to add comments on this article. \'}' $'<AppLink name="login">Sign in</AppLink> or <AppLink name="register">sign up</AppLink> to add comments on this article.'
echo "mutant	structural	pixel	pixel-strict"; cat "$work/mutants/results.tsv"
