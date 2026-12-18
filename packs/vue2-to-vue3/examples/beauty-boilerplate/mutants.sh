#!/usr/bin/env bash
# Plants the defects pre-registered in ../../proof/PREREG.md, one at a time, into a copy of the Vue 3 port, builds it like
# build-port.sh does, captures the states each one touches with the proof's own flow steps (console recorded), and judges it
# four ways against the original captured twice by gate.sh: structure, default pixel (tolerant), strict pixel at the noise floor,
# and the console check. A control row (the port unchanged, built and judged the same way) must pass all four; without it a
# "caught" may be a broken build. The mock writes nothing, so states need no replay.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> [device]     Uses <workdir>/original-captures from gate.sh when
# there, else captures the original itself; installs port/node_modules when missing. Result: <workdir>/mutants/results.tsv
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
mkdir -p "$work/mutants"
api="${WEB_PROOF_API:-http://127.0.0.1:18095}"
subflow() { node -e 'const f=require(process.argv[1]);const want=process.argv.slice(3);f.states=f.states.filter(s=>want.includes(s.name));require("fs").writeFileSync(process.argv[2],JSON.stringify(f))' "$here/flow.json" "$@"; }
node "$here/mock-api/server.mjs" "${api##*:}" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}
console_verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin); s=d.get("states",d); vals=s.values() if isinstance(s,dict) else s; print("fail" if any((v.get("verdict") if isinstance(v,dict) else None)=="fail" for v in vals) else "pass")' || echo error
}

# mutate <name> "<states>" then pairs of: <file> <text to find> <replacement> (each text must occur once in its file)
mutate() {
  local name="$1" states="$2" dir="$work/mutants/$1"
  shift 2
  if [ -n "${ONLY:-}" ] && [[ " $ONLY " != *" $name "* ]]; then return 0; fi
  rm -rf "$dir" && mkdir -p "$dir/src"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$dir/src"
  while [ $# -gt 0 ]; do
    python3 - "$dir/src/$1" "$2" "$3" <<'PY'
import sys
p, a, b = sys.argv[1:4]
s = open(p).read()
assert s.count(a) == 1, f"pattern must occur once in {p}: {a!r} ({s.count(a)})"
open(p, "w").write(s.replace(a, b, 1))
PY
    shift 3
  done
  ln -s "$here/port/node_modules" "$dir/src/node_modules"
  # the same steps as build-port.sh: the port's own build, the API address, the offline fonts
  (cd "$dir/src" && VITE_API_URL="$api" npx vite build >/dev/null 2>&1)
  rm -rf "$dir/dist" && cp -R "$dir/src/dist" "$dir/dist" && "$here/offline/apply.sh" "$dir/dist"
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  node "$RWA" web capture "$dir/dist" --flow "$dir/flow.json" --device "$device" --console --out "$dir/out" >/dev/null 2>&1 || true
  local s p q c
  # each report goes to a file: the CLI exits non-zero on a failing state
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b" --json >"$dir/structural.json" 2>/dev/null || true
  s=$(verdict <"$dir/structural.json" || true)
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant --json >"$dir/pixel-default.json" 2>/dev/null || true
  p=$(verdict <"$dir/pixel-default.json" || true)
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b" --json >"$dir/pixel-strict.json" 2>/dev/null || true
  q=$(verdict <"$dir/pixel-strict.json" || true)
  node "$RWA" web console "$orig/original-a" "$dir/out" "$dir/out" --flow "$dir/flow.json" --out "$dir/console.json" >/dev/null 2>&1 || true
  c=$(console_verdict <"$dir/console.json" || true)
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" "$c" | tee -a "$work/mutants/results.tsv"
}

S=src
[ -n "${ONLY:-}" ] || : > "$work/mutants/results.tsv"
# control: the port unchanged, over every state a defect below touches
mutate control-unchanged "home home-typed home-checkbox home-modal-closed home-pager-next menu-open menu-outside not-found profile-guard news-from-header home-toast-navigate news-limit-20 login-ok logout login-invalid" \
  $S/main.js "app.mount(host)" "app.mount(host)"
mutate model-event-vue2 home-typed \
  $S/components/UiInputText.vue "onInput: event => emit('update:modelValue', event.target.value)" "onInput: event => emit('input', event.target.value)"
mutate checkbox-model-option home-checkbox \
  $S/components/UiCheckbox.vue "onChange: event => emit('update:modelValue', event.target.checked)" "onChange: event => emit('change', event.target.checked)"
mutate sync-not-migrated home-modal-closed \
  $S/pages/Home.vue 'v-model:show="isShownModal"' ':show="isShownModal"'
mutate pager-reads-prop home-pager-next \
  $S/components/UiPaginationOffset.vue "const isDisabledPrevBtn = computed(() => currentOffset.value < props.limit)" "const isDisabledPrevBtn = computed(() => props.offset < props.limit)" \
  $S/components/UiPaginationOffset.vue "  return currentOffset.value >= stop" "  return props.offset >= stop"
mutate listeners-dropped home \
  $S/components/icons/UiBaseIcon.vue "defineOptions({ name: 'UiIconBase' })" "defineOptions({ name: 'UiIconBase', inheritAttrs: false })
import { useAttrs } from 'vue'
const attrs = useAttrs()
const notListeners = () => Object.fromEntries(Object.entries(attrs).filter(([k]) => !/^on[A-Z]/.test(k)))" \
  $S/components/icons/UiBaseIcon.vue '<span class="ui-icon-base component">' '<span class="ui-icon-base component" v-bind="notListeners()">'
mutate class-on-inner home \
  $S/components/icons/UiBaseIcon.vue "defineOptions({ name: 'UiIconBase' })" "defineOptions({ name: 'UiIconBase', inheritAttrs: false })" \
  $S/components/icons/UiBaseIcon.vue ':is="icons[iconName]"' ':is="icons[iconName]"
      v-bind="$attrs"'
mutate slot-check-vue2 menu-open \
  $S/components/UiBaseMenuDropdown.vue "(slots.default()[0]?.type !== 'ul')" "(slots.default[0].tag !== 'ul')"
mutate outside-listener-missing menu-outside \
  $S/components/UiOnClickOutside.vue "      document.addEventListener('click', listener, true)" "      void listener"
mutate catch-all-missing not-found \
  $S/router/routes.js "    path: '/:pathMatch(.*)*'," "    path: '/404',"
mutate guard-lets-through profile-guard \
  $S/router/middlewares.js "  if (isAuthRoute) return { name: 'login' }" "  if (isAuthRoute) return"
mutate active-class-missing news-from-header \
  $S/router/index.js "  linkActiveClass: 'is-active'," ""
mutate toast-route-watch-dropped home-toast-navigate \
  $S/components/UiToastList.vue "watch(() => route.fullPath, clearToastList)" "void watch"
mutate query-props-dropped news-limit-20 \
  $S/router/routes.js "    props: routePropResolver" "    props: false"
mutate user-not-awaited login-ok \
  $S/pages/Login.vue "    await userStore.getCurrent()" "    userStore.getCurrent()"
mutate logout-keeps-user logout \
  $S/services/auth.service.js "  useUserStore(pinia).SET_CURRENT_USER({})" ""
mutate error-text-status login-invalid \
  $S/pages/Login.vue "error.value = e.status === 404 ? 'User with same email not found' : e.message" "error.value = e.status === 404 ? 'User with same email not found' : e.statusMessage"
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\tconsole\n'; cat "$work/mutants/results.tsv"
