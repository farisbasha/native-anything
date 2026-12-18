#!/usr/bin/env bash
# Seed nine defects, one at a time, into a copy of the Next.js port and check that the structural check, the pixel check with
# the default thresholds and the strict pixel check (budget = the noise floor of the original) each report them. The reference is
# the original captured twice: reuses <workdir>/original-captures when gate.sh made them, captures home and article itself if not.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>     Result: <workdir>/mutants/results.tsv
# Needs node 22, git, npm, Chrome and `rwa` built, like gate.sh. Both apps are built with WEB_PROOF_API=http://127.0.0.1:$PORT.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
PORT=${PORT:-18095}
export WEB_PROOF_API="http://127.0.0.1:$PORT"
export NEXT_PUBLIC_API_HOST="$WEB_PROOF_API" NEXT_OUTPUT=export NEXT_TELEMETRY_DISABLED=1
device=desktop-1280
orig="$work/original-captures/$device"
ref="$orig/original-a"
mkdir -p "$work/mutants"
cat > "$work/mutants/flow.json" <<'JSON'
{ "start": "/", "states": [ { "name": "home" }, { "name": "home-tag", "actions": [{ "tap": "dragons" }] }, { "name": "article", "start": "/#/article/bts-army-xcs21l" } ] }
JSON

node "$here/mock-api/server.mjs" "$PORT" & mock=$!
trap 'kill $mock' EXIT
sleep 1

# The reference: the Vite original, captured twice (the second capture is the noise pair). Reuses the captures of gate.sh when
# they are there, builds and captures the two states itself otherwise.
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  for run in a b; do
    for attempt in 1 2 3; do
      rm -rf "$orig/original-$run"
      node "$RWA" web capture "$work/original-dist" --flow "$work/mutants/flow.json" --device $device --out "$orig/original-$run" >/dev/null && break
      [ "$attempt" = 3 ] && exit 1
    done
  done
fi

# one install of the port's dependencies, shared by every mutant as hard links (Turbopack refuses a symlinked node_modules)
base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=out --exclude=.next .) | tar x -C "$base"
  (cd "$base" && npm ci --silent)
fi

verdict() { # compare command output (json) -> pass|fail over every state
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}

. "$here/../../../../scripts/web-proof/mutants-lib.sh"

mutate() { # name, file, text to find, text to put in its place   (ONLY="name name" runs just those, and keeps the other rows)
  local name="$1" file="$2" from="$3" to="$4"
  [ -z "${ONLY:-}" ] || [[ " $ONLY " == *" $name "* ]] || return 0
  [ -z "${ONLY:-}" ] || sed -i "/^$name\t/d" "$work/mutants/results.tsv"
  rm -rf "$work/mutants/$name" && mkdir -p "$work/mutants/$name/src-copy"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=out --exclude=.next .) | tar x -C "$work/mutants/$name/src-copy"
  python3 - "$work/mutants/$name/src-copy/$file" "$from" "$to" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert a in s, f"pattern not found in {p}: {a}"
open(p, "w").write(s.replace(a, b, 1))
PY
  (cd "$work/mutants/$name/src-copy" && cp -al "$base/node_modules" node_modules && npx next build >/dev/null && rm -rf node_modules)
  # a late third-party font can make Chrome miss its load event once in a while: try again, up to three times
  for attempt in 1 2 3; do
    node "$RWA" web capture "$work/mutants/$name/src-copy/out" --flow "$work/mutants/flow.json" --device $device --out "$work/mutants/$name/out" >/dev/null && break
    [ "$attempt" = 3 ] && return 1
  done
  local s p q
  s=$(verdict_of s "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json")
  p=$(verdict_of p "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --tolerant)
  q=$(verdict_of q "$ref" "$work/mutants/$name/out" --flow "$work/mutants/flow.json" --pixel --device $device --noise "$orig/original-a,$orig/original-b")
  printf '%s\t%s\t%s\t%s\n' "$name" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}
[ -n "${ONLY:-}" ] || : > "$work/mutants/results.tsv"
# control: the port unchanged; it must pass all three checks
mutate control-unmodified src/views/Home.jsx '<div className="col-md-9">' '<div className="col-md-9">'
mutate text-changed src/components/FeedToggler/FeedToggler.jsx 'text="Global Feed"' 'text="Global Feeds"'
mutate element-missing src/components/ArticlesPreview/ArticlesPreview.jsx '<span>Read more...</span>' ''
mutate block-shifted src/views/Home.jsx '<div className="col-md-9">' '<div className="col-md-9" style={{ marginTop: 40 }}>'
mutate colour-slightly-off src/styles.css '--brand: #33aa44;' '--brand: #2ea043;'
# Same words, one space less: a link, the text between two links, a link (the icon fonts are blocked on the Linux box, so a space next to an icon glyph is not visible there).
mutate whitespace-lost src/components/CommentEditor/CommentEditor.jsx '</Link> or <Link' '</Link>or <Link'
# Same words and spaces, different text nodes: `( {n} )` is three text nodes in JSX, a template string is one.
mutate text-node-split-counter src/components/FavButton/FavButton.jsx '<span className="counter"> ( {favoritesCount} )</span>' '<span className="counter">{` ( ${favoritesCount} )`}</span>'
# react-router's NavLink sets aria-current="page"; next/link does not, the NavLink of this pack does.
mutate aria-current-dropped src/components/NavLink/NavLink.jsx 'aria-current={isActive ? "page" : undefined}' ''
# The redirect of the original's hash addresses (`/#/article/x`) removed: the article state opens the home page.
mutate hash-redirect-dropped src/app/layout.jsx 'location.replace(location.hash.slice(1));' ''
# The "active" class of the current link forgotten.
mutate active-class-dropped src/components/NavItem/NavItem.jsx '`nav-link ${isActive ? "active" : ""}`' '"nav-link "'
[ -z "${EXTRA:-}" ] || . "$EXTRA" # more defects (scripts/web-proof/extra-mutants/)
echo "mutant	structural	pixel	pixel-strict"; cat "$work/mutants/results.tsv"
