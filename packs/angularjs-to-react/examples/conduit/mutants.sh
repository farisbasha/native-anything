#!/usr/bin/env bash
# Seeds defects, one at a time, into a copy of the React port, captures the states each one touches with the proof's own flow
# steps, and checks whether the structural check, the pixel check with default thresholds and the strict pixel check (budget =
# the noise floor of the original) report it. Most defects are behaviour: they change nothing until a scripted step runs.
# Reference: the original captured twice by gate.sh (<workdir>/original-captures), or captured here.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> [device]     Result: <workdir>/mutants/results.tsv
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
device="${2:-desktop-1280}"
PORT=${PORT:-18095}
export WEB_PROOF_API="http://127.0.0.1:$PORT" VITE_API_HOST="http://127.0.0.1:$PORT"
orig="$work/original-captures/$device"
mkdir -p "$work/mutants"

# the flow of one mutant = the states of the proof's flow it names, unchanged
subflow() { node -e 'const f=require(process.argv[1]);const want=process.argv.slice(3);f.states=f.states.filter(s=>want.includes(s.name));require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$here/flow.json" "$@"; }

node "$here/mock-api/server.mjs" "$PORT" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  for run in a b; do node "$RWA" web capture "$work/original-dist" --flow "$here/flow.json" --device "$device" --out "$orig/original-$run" >/dev/null; done
fi

base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$base"
  # the port's copy-assets.mjs reads ../../assets/main.css (checked by its sha256): the same layout next to the copy
  mkdir -p "$work/mutants/assets" && cp "$here/assets/main.css" "$work/mutants/assets/main.css"
  (cd "$base" && npm ci --silent && node scripts/copy-assets.mjs)
fi

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}

mutate() { # name, "state1 state2", file, text to find, replacement
  local name="$1" states="$2" file="$3" from="$4" to="$5" dir="$work/mutants/$1"
  rm -rf "$dir" && mkdir -p "$dir/src-copy"
  (cd "$base" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$dir/src-copy"
  python3 - "$dir/src-copy/$file" "$from" "$to" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert s.count(a) == 1, f"pattern must occur once in {p}: {a!r} ({s.count(a)})"
open(p, "w").write(s.replace(a, b, 1))
PY
  (cd "$dir/src-copy" && ln -s "$base/node_modules" node_modules && npx vite build >/dev/null)
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  for attempt in 1 2 3; do
    node "$RWA" web capture "$dir/src-copy/dist" --flow "$dir/flow.json" --device "$device" --out "$dir/out" >/dev/null 2>&1 && break
    [ "$attempt" = 3 ] && { printf '%s\t%s\terror\terror\terror\n' "$name" "$states" | tee -a "$work/mutants/results.tsv"; return 0; }
  done
  local s p q
  s=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b" --json 2>/dev/null | verdict || true)
  p=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant --json 2>/dev/null | verdict || true)
  q=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b" --json 2>/dev/null | verdict || true)
  printf '%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}

: > "$work/mutants/results.tsv"
# control: the port unchanged, built and captured like every mutant; it must pass all three checks
mutate control-unchanged "home editor-filled login-invalid" src/pages/Home.tsx "export function Home() {" "export function Home() {"
# ---- looks: a page load shows them
mutate text-changed home src/pages/Home.tsx "{'\n                Global Feed\n              '}" "{'\n                Global Feeds\n              '}"
mutate element-missing home src/components/ArticlePreview.tsx '<span>Read more...</span>' ''
mutate outline-class-swapped home src/components/Buttons.tsx "article.favorited ? 'btn-primary' : 'btn-outline-primary'" "article.favorited ? 'btn-primary' : 'btn-outline-secondary'"
# `&nbsp;New Article` in the header: the no-break space is a character, a plain space collapses against the icon
mutate nbsp-dropped home-signed-in src/components/Header.tsx "{'\u00a0New Article\n        '}" "{'New Article\n        '}"
# ng-show keeps a hidden node in the DOM; removing it instead changes nothing on screen
mutate hidden-node-removed login src/components/ListErrors.tsx "    <list-errors>" "    errors === undefined ? null : <list-errors>"
# ---- behaviour: only a scripted step shows them
# ng-keyup on Enter (keyCode 13) no longer adds the tag
mutate enter-adds-no-tag editor-filled src/pages/Editor.tsx 'if (e.keyCode === 13) addTag();' 'if (e.keyCode === 10) addTag();'
# the second page asks for offset 20 instead of 10
mutate page-offset-wrong home-page-2 src/api.ts 'offset: limit * (page - 1)' 'offset: limit * page'
# the API's 422 is not shown under the sign-in form
mutate errors-not-shown login-invalid src/pages/Auth.tsx 'setErrors(err instanceof HttpError ? err.data?.errors : undefined);' ''
# the API's errors in reverse order (ng-repeat over the object keeps the API's order)
mutate errors-reordered register-invalid src/components/ListErrors.tsx 'Object.entries(errors) : []' 'Object.entries(errors).reverse() : []'
# a signed-out visitor's heart tap no longer leads to the sign-up page
mutate favorite-no-redirect favorite-signed-out src/components/Buttons.tsx "      navigate('/register');
      return;
    }
    if (article.favorited)" "      return;
    }
    if (article.favorited)"
# the token header is forgotten: the feed answers 401 and the interceptor signs the visitor out
mutate feed-without-token home-signed-in src/api.ts 'if (token) headers.Authorization = `Token ${token}`;' ''
# $urlRouterProvider.otherwise('/') forgotten: an unknown address no longer lands on the home page
mutate otherwise-missing unknown-route src/App.tsx "      { path: '*', loader: () => redirect('/') }," ''
# the comment box keeps the posted text
mutate comment-box-kept article-signed-in-comment src/pages/Article.tsx "setForm({ isSubmitting: false, body: '' });" "setForm((f) => ({ ...f, isSubmitting: false }));"
# own profile not recognised: Follow instead of Edit Profile Settings
mutate own-profile-missed profile-favorites-signed-in src/pages/Profile.tsx "!!userStore.current && userStore.current.username === loaded.username" "false"
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\n'; cat "$work/mutants/results.tsv"
