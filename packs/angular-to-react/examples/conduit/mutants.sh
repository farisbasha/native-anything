#!/usr/bin/env bash
# Seed fifteen defects, one at a time, into a copy of the React port and check that the structural check, the pixel check with
# the default thresholds and the strict pixel check (budget = the noise floor of the original) each report them. The reference is
# the original captured twice: reuses <workdir>/original-captures when gate.sh made them, captures home and article itself if not.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>     Result: <workdir>/mutants/results.tsv
# Needs node 22, git, npm, Chrome and `rwa` built, like gate.sh. The original is built with WEB_PROOF_API=http://127.0.0.1:$PORT.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
PORT=${PORT:-18095}
export WEB_PROOF_API="http://127.0.0.1:$PORT"
export VITE_API_HOST="http://127.0.0.1:$PORT"
device=desktop-1280
orig="$work/original-captures/$device"
ref="$orig/original-a"
mkdir -p "$work/mutants"
cat > "$work/mutants/flow.json" <<'JSON'
{ "start": "/", "states": [ { "name": "home" }, { "name": "home-tag", "actions": [{ "tap": "dragons" }] }, { "name": "article", "start": "/article/sample-article" } ] }
JSON

# The reference: the Angular original, captured twice (the second capture is the noise pair). Reuses the captures of gate.sh when
# they are there, builds and captures the two states itself otherwise.
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  node "$here/mock-api/server.mjs" "$PORT" & early_mock=$!
  sleep 1
  for run in a b; do
    for attempt in 1 2 3; do
      rm -rf "$orig/original-$run"
      node "$RWA" web capture "$work/original-dist" --flow "$work/mutants/flow.json" --device $device --out "$orig/original-$run" >/dev/null && break
      [ "$attempt" = 3 ] && exit 1
    done
  done
  kill "$early_mock"
fi

# one install of the port's dependencies, shared by every mutant (a symlink, never copied)
base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$base"
  (cd "$base" && npm ci --silent)
fi

node "$here/mock-api/server.mjs" "$PORT" & mock=$!
trap 'kill $mock' EXIT
sleep 1

verdict() { # compare command output (json) -> pass|fail over every state
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}

. "$here/../../../../scripts/web-proof/mutants-lib.sh"

mutate() { # name, file, text to find, text to put in its place
  local name="$1" file="$2" from="$3" to="$4"
  rm -rf "$work/mutants/$name" && mkdir -p "$work/mutants/$name/src-copy"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$work/mutants/$name/src-copy"
  python3 - "$work/mutants/$name/src-copy/$file" "$from" "$to" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert a in s, f"pattern not found in {p}: {a}"
open(p, "w").write(s.replace(a, b, 1))
PY
  (cd "$work/mutants/$name/src-copy" && ln -s "$base/node_modules" node_modules && node scripts/fetch-assets.mjs >/dev/null && npx vite build >/dev/null)
  # a late third-party font can make Chrome miss its load event once in a while: try again, up to three times
  for attempt in 1 2 3; do
    node "$RWA" web capture "$work/mutants/$name/src-copy/dist" --flow "$work/mutants/flow.json" --device $device --out "$work/mutants/$name/out" >/dev/null && break
    [ "$attempt" = 3 ] && return 1
  done
  local s p q
  s=$(verdict_of s "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json")
  p=$(verdict_of p "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --tolerant)
  q=$(verdict_of q "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --noise "$orig/original-a,$orig/original-b")
  printf '%s\t%s\t%s\t%s\n' "$name" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}
: > "$work/mutants/results.tsv"
# control: the port unchanged; it must pass all three checks
mutate control-unmodified src/pages/Home.tsx '<div className="banner">' '<div className="banner">'
mutate text-changed src/pages/Home.tsx "{' Global Feed '}" "{' Global Feeds '}"
mutate element-missing src/components/ArticlePreview.tsx '<span>Read more...</span>' ''
mutate block-shifted src/pages/Home.tsx '<div className="banner">' '<div className="banner" style={{ marginTop: 40 }}>'
mutate colour-slightly-off public/styles.css '--brand: #33aa44;' '--brand: #2ea043;'
# Same words, one space less: Angular keeps the single space around an interpolation (" Unfavorite Article "), JSX writes none.
mutate whitespace-lost src/pages/Article.tsx "{\` \${a.favorited ? 'Unfavorite' : 'Favorite'} Article \`}" "{\`\${a.favorited ? 'Unfavorite' : 'Favorite'} Article \`}"
# Same words and spaces, different text nodes: a counter written `({n})` is three nodes in JSX, one in an Angular template.
mutate text-node-split-counter src/pages/Article.tsx "{\`(\${a.favoritesCount})\`}" "({a.favoritesCount})"
# &nbsp; in the template is a character, not a space: dropping it moves the label next to the icon.
mutate nbsp-dropped src/components/FollowButton.tsx "{\` \${NBSP} \${profile.following" "{\` \${profile.following"
# The "active" class of the current tab (routerLinkActive / ngClass in the template) forgotten.
mutate active-class-dropped src/pages/Home.tsx "config.type === 'all' && !config.filters.tag ? 'nav-link active' : 'nav-link'" "'nav-link'"
# Defects 9 to 15 (18 December 2026): written and committed before any run of them. The flow above gained the `home-tag` state (tap a popular tag)
# so that an interaction can be judged; all fifteen are run with it.
mutate banner-weight-lost public/styles.css $'.home-page .banner h1 {\n  font-weight: 700;' $'.home-page .banner h1 {\n  font-weight: 400;'
mutate banner-text-left public/styles.css $'.home-page .banner p {\n  text-align: center;' $'.home-page .banner p {\n  text-align: left;'
mutate sidebar-margin-doubled public/styles.css $'.home-page .sidebar {\n  margin-left: 10px;' $'.home-page .sidebar {\n  margin-left: 20px;'
mutate tag-pill-padding-narrow public/styles.css $'.tag-pill {\n  padding-right: 0.6em;\n  padding-left: 0.6em;' $'.tag-pill {\n  padding-right: 0.3em;\n  padding-left: 0.3em;'
mutate description-truncated src/components/ArticlePreview.tsx '<p>{article.description}</p>' '<p>{article.description.slice(0, 40)}</p>'
mutate logo-alt-dropped src/components/Header.tsx ' alt="Conduit"' ''
mutate tag-link-goes-home src/pages/Home.tsx 'to={`/tag/${encodeURIComponent(t)}`}' 'to="/"'
echo "mutant	structural	pixel	pixel-strict"; cat "$work/mutants/results.tsv"
