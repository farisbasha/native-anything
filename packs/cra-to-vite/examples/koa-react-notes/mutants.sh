#!/usr/bin/env bash
# Plants the defects pre-registered in ../../proof/PREREG.md, one at a time, into a copy of the Vite port, builds it the way
# build-port.sh does (`tsc --noEmit && vite build`, the API address in the build environment, the offline badge substitution),
# captures the states each one touches on both viewports with the proof's own flow steps (console recorded), and judges it four
# ways against the original captured twice: structure, default pixel (tolerant), strict pixel at the noise floor, and the console
# check. A port that does not build is recorded as `build-fail` in every column. A control row (the port unchanged, built and
# judged the same way) must pass all four; without it a "caught" may be a broken build.
# Reuses <workdir>/original-captures from gate.sh when they are there; builds and captures the original itself otherwise.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>      (ONLY="name name" runs just those rows)
# Result: <workdir>/mutants/results.tsv (mutant, devices, structural, pixel-default, pixel-strict, console)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export WEB_PROOF_API="$api"
devices="galaxy-a22-5g desktop-1280"
mkdir -p "$work/mutants"
subflow() { node -e 'const f=require(process.argv[1]);const want=process.argv.slice(3);f.states=f.states.filter(s=>want.includes(s.name));require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$here/flow.json" "$@"; }

node "$here/mock-api/server.mjs" "${api##*:}" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1

# the reference: the original captured twice per viewport (all states, so every row below has its states)
for device in $devices; do
  for run in a b; do
    d="$work/original-captures/$device/original-$run"
    [ -d "$d" ] && [ -n "$(ls "$d"/*.tree.json 2>/dev/null)" ] && continue
    [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
    node "$RWA" web capture "$work/original-dist" --flow "$here/flow.json" --device "$device" --console --out "$d" >/dev/null
  done
done

# one install of the port's dependencies, shared by every mutant through a symlink
base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$base"
  "$here/fetch-assets.sh" "$base"
  (cd "$base" && npm ci --silent --no-audit --no-fund)
fi

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}
console_verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin); s=d.get("states",d); vals=s.values() if isinstance(s,dict) else s; print("fail" if any((v.get("verdict") if isinstance(v,dict) else None)=="fail" for v in vals) else "pass")' || echo error
}
worst() { # the worst of several verdicts: fail > error > pass
  case " $* " in *" fail "*) echo fail ;; *" error "*) echo error ;; *) echo pass ;; esac
}

# mutate <name> "<states>" <build-env> then triples of: <file> <text to find> <replacement> (each text must occur once in its
# file; an empty replacement deletes it; the file "-" with the text "rm" and a path as the third deletes that path)
mutate() {
  local name="$1" states="$2" benv="$3" dir="$work/mutants/$1"
  shift 3
  if [ -n "${ONLY:-}" ] && [[ " $ONLY " != *" $name "* ]]; then return 0; fi
  rm -rf "$dir" && mkdir -p "$dir/src"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$dir/src"
  "$here/fetch-assets.sh" "$dir/src"
  while [ $# -gt 0 ]; do
    if [ "$1" = - ]; then rm -rf "${dir:?}/src/$3"; shift 3; continue; fi
    python3 - "$dir/src/$1" "$2" "$3" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert s.count(a) == 1, f"pattern must occur once in {p}: {a!r} ({s.count(a)})"
open(p, "w").write(s.replace(a, b, 1))
PY
    shift 3
  done
  ln -s "$base/node_modules" "$dir/src/node_modules"
  # the same steps as build-port.sh; <build-env> replaces VITE_API_URL=<api> when a defect is in the build environment
  local env_args=("VITE_API_URL=$api")
  [ "$benv" = - ] || env_args=($benv)
  if ! (cd "$dir/src" && env -u VITE_API_URL "${env_args[@]}" npm run build --silent >"$dir/build.log" 2>&1); then
    printf '%s\t%s\tbuild-fail\tbuild-fail\tbuild-fail\tbuild-fail\n' "$name" "$states" | tee -a "$work/mutants/results.tsv"
    return 0
  fi
  rm -rf "$dir/dist" && cp -R "$dir/src/dist" "$dir/dist" && "$here/offline/apply.sh" "$dir/dist"
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  local S=() P=() Q=() C=() device orig
  for device in $devices; do
    orig="$work/original-captures/$device"
    node "$RWA" web capture "$dir/dist" --flow "$dir/flow.json" --device "$device" --console --out "$dir/out/$device" >/dev/null 2>&1 || true
    # each report goes to a file: the CLI exits non-zero on a failing state
    node "$RWA" web compare "$orig/original-a" "$dir/out/$device" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b" --json >"$dir/$device-structural.json" 2>/dev/null || true
    S+=("$(verdict <"$dir/$device-structural.json" || true)")
    node "$RWA" web compare "$orig/original-a" "$dir/out/$device" --flow "$dir/flow.json" --pixel --device "$device" --tolerant --json >"$dir/$device-pixel-default.json" 2>/dev/null || true
    P+=("$(verdict <"$dir/$device-pixel-default.json" || true)")
    node "$RWA" web compare "$orig/original-a" "$dir/out/$device" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b" --json >"$dir/$device-pixel-strict.json" 2>/dev/null || true
    Q+=("$(verdict <"$dir/$device-pixel-strict.json" || true)")
    node "$RWA" web console "$orig/original-a" "$dir/out/$device" "$dir/out/$device" --flow "$dir/flow.json" --out "$dir/$device-console.json" >/dev/null 2>&1 || true
    C+=("$(console_verdict <"$dir/$device-console.json" || true)")
  done
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$(worst "${S[@]}")" "$(worst "${P[@]}")" "$(worst "${Q[@]}")" "$(worst "${C[@]}")" | tee -a "$work/mutants/results.tsv"
}

[ -n "${ONLY:-}" ] || : > "$work/mutants/results.tsv"
API_STATES="login-wrong-password login-ok dashboard-reload user-menu edit-note signup-duplicate signup-ok forgot-sent reset-ok"
DEEP_STATES="not-found maintenance login signup forgot reset dashboard-signed-out"
# control: the port unchanged, over every state a defect below touches
mutate control-unchanged "home $API_STATES $DEEP_STATES" - \
  src/index.tsx 'document.getElementById("root")' 'document.getElementById("root")'
mutate api-env-not-in-build "$API_STATES" "REACT_APP_API_URL=$api" \
  src/index.tsx 'document.getElementById("root")' 'document.getElementById("root")'
mutate api-env-old-prefix "$API_STATES" - \
  src/common/axios.ts 'import.meta.env.VITE_API_URL' 'import.meta.env.REACT_APP_API_URL'
mutate process-env-shim "$API_STATES" - \
  src/common/axios.ts 'import.meta.env.VITE_API_URL' 'process.env.REACT_APP_API_URL' \
  vite.config.mts '  plugins: [react({ jsxRuntime: "classic" })],' '  plugins: [react({ jsxRuntime: "classic" })],
  define: { "process.env": {} },'
mutate reset-url-old-prefix "forgot forgot-sent" - \
  src/components/user/forms/ForgotForm.tsx 'import.meta.env.VITE_URL' 'import.meta.env.REACT_APP_URL'
mutate public-url-left "home login-ok" - \
  index.html 'href="/favicon.ico"' 'href="%PUBLIC_URL%/favicon.ico"' \
  index.html 'href="/koa-react-notes-icon.png"' 'href="%PUBLIC_URL%/koa-react-notes-icon.png"' \
  index.html 'href="/manifest.json"' 'href="%PUBLIC_URL%/manifest.json"'
mutate relative-base "home $DEEP_STATES" - \
  vite.config.mts '  plugins: [react({ jsxRuntime: "classic" })],' '  plugins: [react({ jsxRuntime: "classic" })],
  base: "./",'
mutate camelcase-locals-missing "home not-found maintenance" - \
  vite.config.mts '    modules: { localsConvention: "camelCase" },' ''
mutate viewport-meta-dropped "home login login-ok" - \
  index.html '    <meta name="viewport" content="width=device-width, initial-scale=1" />
' ''
mutate tilde-imports-dropped "home login login-ok" - \
  src/assets/css/app.scss '@import "~sanitize.css";
@import "~sanitize.css/forms";
@import "~sanitize.css/typography";' ''
mutate global-css-after-modules "home login signup" - \
  src/App.tsx 'import "@/assets/css/app.scss";
' '' \
  src/App.tsx 'import GAListener from "@/common/ga-listener";' 'import GAListener from "@/common/ga-listener";
import "@/assets/css/app.scss";'
mutate public-fonts-missing "home login login-ok" - \
  - rm public/fonts
mutate alias-missing "home" - \
  vite.config.mts '      { find: "@", replacement: src },
' ''
mutate type-error "home" - \
  src/common/truncate.ts 'export const truncate' 'export const typeCheckDefect: number = "1";
export const truncate'
mutate template-title "home login-ok" - \
  index.html '<title>Koa-React-Notes</title>' '<title>Vite + React + TS</title>'
mutate strict-mode-added "home login-ok user-menu" - \
  src/index.tsx '  <Provider store={configureStore()}>' '  <React.StrictMode><Provider store={configureStore()}>' \
  src/index.tsx '  </Provider>,' '  </Provider></React.StrictMode>,'
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\tconsole\n'; cat "$work/mutants/results.tsv"
