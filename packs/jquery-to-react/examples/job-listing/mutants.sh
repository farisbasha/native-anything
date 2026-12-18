#!/usr/bin/env bash
# Plants defects, one at a time, into a copy of the React port, builds it with the proof's own build-port.sh, captures the states
# each one touches with the proof's flow steps (the mock reset before each capture), and judges it three ways against the original
# captured twice by gate.sh: structure, default pixel, strict pixel at the noise floor. A control row (the port unchanged, built and
# judged the same way) must pass all three; without it a "caught" may be a broken build.
# The mock keeps what the flow writes, so a state is only comparable after the same writing states ran before it: each defect's
# state list includes the earlier writing states of the flow (create-done before edit-done and delete-done), run in flow order.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> [device]     Uses <workdir>/original-captures from gate.sh when there,
# else captures the original itself.
# Result: <workdir>/mutants/results.tsv
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
device="${2:-desktop-1280}"
orig="$work/original-captures/$device"
# On a fresh machine (the hosted web-mutants workflow) the reference is captured here, the way gate.sh captures it.
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  root="$(cd "$here/../../../.." && pwd)"
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  "$root/scripts/web-proof/capture.sh" "$here" "$work/original-dist" original "$work/original-captures"
fi
[ -d "$here/port/node_modules" ] || (cd "$here/port" && npm ci --silent)
# the stylesheets the port's build fetches (package.json "build" runs scripts/fetch-assets.mjs, pinned by sha256)
[ -d "$here/port/public" ] || (cd "$here/port" && node scripts/fetch-assets.mjs)
mkdir -p "$work/mutants"
subflow() { node -e 'const f=require(process.argv[1]);const want=process.argv.slice(3);f.states=f.states.filter(s=>want.includes(s.name));require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$here/flow.json" "$@"; }
node "$here/mock-api/server.mjs" 3000 >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}

mutate() { # name, "state1 state2", file, text to find, replacement
  local name="$1" states="$2" file="$3" from="$4" to="$5" dir="$work/mutants/$1"
  rm -rf "$dir" && mkdir -p "$dir/src"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$dir/src"
  python3 - "$dir/src/$file" "$from" "$to" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert s.count(a) == 1, f"pattern must occur once in {p}: {a!r} ({s.count(a)})"
open(p, "w").write(s.replace(a, b, 1))
PY
  ln -s "$here/port/node_modules" "$dir/src/node_modules"
  mkdir -p "$dir/src/public/css" && cp "$here/port/public/css/"*.css "$dir/src/public/css/"
  # the same steps as the port's own build (package.json "build"), the stylesheets already fetched
  (cd "$dir/src" && npx tsc --noEmit -p . >/dev/null && npx vite build >/dev/null && npx vite build --ssr src/prerender.tsx --outDir dist-ssr >/dev/null && node scripts/prerender.mjs)
  rm -rf "$dir/dist" && cp -R "$dir/src/dist" "$dir/dist"
  mkdir -p "$dir/dist/images" && cp "$here/placeholders/"*.jpg "$dir/dist/images/" && "$here/placeholders/apply.sh" "$dir/dist/images"
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  "$here/reset.sh" port
  node "$RWA" web capture "$dir/dist" --flow "$dir/flow.json" --device "$device" --out "$dir/out" >/dev/null 2>&1 || true
  local s p q
  s=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b" --json 2>/dev/null | verdict || true)
  p=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant --json 2>/dev/null | verdict || true)
  q=$(node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b" --json 2>/dev/null | verdict || true)
  printf '%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}

: > "$work/mutants/results.tsv"
# control: the port unchanged
mutate control-unchanged "home signin dashboard create-open create-done edit-done delete-done" src/pages/index.tsx "mount(<Home />);" "mount(<Home />);"
# ---- looks
mutate text-changed home src/Chrome.tsx "<a href=\"signup.html\">Sign Up</a>" "<a href=\"signup.html\">Signup</a>"
mutate truncation-off-by-one home src/pages/index.tsx "\`\${s.slice(0, n + 1)}...\`" "\`\${s.slice(0, n)}...\`"
mutate parser-repair-ignored single src/pages/single.tsx "      <p />
      <h6>{label}</h6>
      {value}
      <p />" "      <p>
        <h6>{label}</h6>
        {value}
      </p>"
# ---- behaviour: only a scripted step shows them
mutate carousel-next-ignored carousel-next src/pages/index.tsx "onClick={slide((i) => i + 1)}" "onClick={(e) => e.preventDefault()}"
mutate guard-missing dashboard-signed-out src/pages/dashboard.tsx "      window.location.href = 'signin.html';
      return;" "      return;"
mutate signin-ignores-admin dashboard src/pages/signin.tsx "if (found?.is_admin) {" "if (found) {"
mutate no-fade create-open src/pages/dashboard.tsx "                  editOut();
                  tableOut();
                  createIn();" "                  editOut();
                  createIn();"
mutate json-instead-of-form create-done src/api.ts "body = typeof data === 'string' ? data : param(data);" "body = typeof data === 'string' ? data : JSON.stringify(data);"
mutate list-not-emptied create-done src/pages/dashboard.tsx "      setRows([]);
      getJobListing();
      backToTable();
      showToast('Job successfully created', 'success');" "      getJobListing();
      backToTable();
      showToast('Job successfully created', 'success');"
mutate option-value-sent "create-done edit-done" src/pages/dashboard.tsx "const selectedText = (s: HTMLSelectElement | null) => s?.selectedOptions[0]?.text ?? '';" "const selectedText = (s: HTMLSelectElement | null) => s?.value ?? '';"
mutate select-bug-fixed edit-open src/pages/dashboard.tsx "      setTypeLabels((l) => l.map((x, i) => (i === ti ? job.job_type : x)));" "      void ti;"
mutate delete-no-toast "create-done edit-done delete-done" src/pages/dashboard.tsx "      showToast('Job successfully deleted', 'success');" ""
mutate signup-admin signup-not-admin src/pages/signup.tsx "is_admin: false, password" "is_admin: true, password"
mutate logout-keeps-user logout src/pages/dashboard.tsx "      localStorage.removeItem('jsonServerUser');
      window.location.href = 'signin.html';" "      window.location.href = 'signin.html';"
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\n'; cat "$work/mutants/results.tsv"
