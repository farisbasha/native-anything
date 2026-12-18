#!/usr/bin/env bash
# Plants the seventeen defects pre-registered in ../../proof/PREREG.md, one at a time, into a copy of the React port, builds it as
# the port's own `npm run build` does, captures the states each one touches with the proof's own flow steps (console recorded), and
# judges it four ways against the original captured twice: structure, default pixel (tolerant), strict pixel at the noise floor, and
# the console check. A control row (the port unchanged, built and judged the same way) must pass all four; without it a "caught" may
# be a broken build.
# The mock keeps what the flow writes, so a state is only comparable after the same writing states ran before it: each defect's state
# list gets the writing states that come before it in flow.json, run in flow order, from freshly reset data.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> [device]     Reuses <workdir>/original-captures from gate.sh when present,
# builds and captures the original itself otherwise. Result: <workdir>/mutants/results.tsv
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
RWA="${RWA:?set RWA to dist/src/cli.js}"
device="${2:-desktop-1280}"
export WEB_PROOF_API="${WEB_PROOF_API:-http://127.0.0.1:18095}"
export VITE_API_HOST="$WEB_PROOF_API"
orig="$work/original-captures/$device"
mkdir -p "$work/mutants"
# the states of flow.json that write to the API, in flow order
WRITING="note-create-enter note-create-click note-create-filtered note-edit-save note-delete-list note-delete-nav notes-empty"
subflow() { # <out> <state>...: the named states plus every writing state before the last of them, in flow order
  node -e '
const f = require(process.argv[1]); const want = new Set(process.argv.slice(4)); const writing = new Set(process.argv[3].split(" "));
const last = Math.max(...f.states.map((s, i) => (want.has(s.name) ? i : -1)));
f.states = f.states.filter((s, i) => want.has(s.name) || (writing.has(s.name) && i < last));
require("fs").writeFileSync(process.argv[2], JSON.stringify(f));' "$here/flow.json" "$1" "$WRITING" "${@:2}"
}

node "$here/mock-api/server.mjs" "${WEB_PROOF_API##*:}" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1

# The reference: the original, captured twice over the whole flow (data reset before each run).
if [ ! -d "$orig/original-a" ] || [ ! -d "$orig/original-b" ]; then
  [ -d "$work/original-dist" ] || "$here/build-original.sh" "$work/original-dist"
  for run in a b; do
    "$here/reset.sh" original
    node "$RWA" web capture "$work/original-dist" --flow "$here/flow.json" --device "$device" --console --out "$orig/original-$run" >/dev/null
  done
fi

# one install of the port's dependencies, shared by every mutant (a symlink, never copied)
base="$work/mutants/base"
if [ ! -d "$base/node_modules" ]; then
  rm -rf "$base" && mkdir -p "$base"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=dist .) | tar x -C "$base"
  (cd "$base" && npm ci --silent)
fi

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}
console_verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin); s=d.get("states",d); vals=s.values() if isinstance(s,dict) else s; print("fail" if any((v.get("verdict") if isinstance(v,dict) else None)=="fail" for v in vals) else "pass")' || echo error
}
. "$here/../../../../scripts/web-proof/mutants-lib.sh"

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
  ln -s "$base/node_modules" "$dir/src/node_modules"
  # the same steps as the port's `npm run build` (copy-showdown, type check, vite build)
  (cd "$dir/src" && node scripts/copy-showdown.mjs && npx tsc --noEmit && npx vite build >/dev/null 2>&1)
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  "$here/reset.sh" port
  node "$RWA" web capture "$dir/src/dist" --flow "$dir/flow.json" --device "$device" --console --out "$dir/out" >/dev/null 2>&1 || true
  local s p q c
  s=$(verdict_of s "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b")
  p=$(verdict_of p "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant)
  q=$(verdict_of q "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b")
  node "$RWA" web console "$orig/original-a" "$dir/out" "$dir/out" --flow "$dir/flow.json" --out "$dir/console.json" >/dev/null 2>&1 || true
  c=$(console_verdict <"$dir/console.json" || true)
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" "$c" | tee -a "$work/mutants/results.tsv"
}

A=src/App.tsx
[ -n "${ONLY:-}" ] || : > "$work/mutants/results.tsv"
# control: the port unchanged, over every state a defect below touches
mutate control-unchanged "notes notes-filter note-view note-edit note-missing note-bad-action unknown-route note-create-blank note-create-enter note-create-click note-create-filtered note-edit-save notes-after-edit note-delete-list note-delete-nav" \
  $A "createHashRouter([{ path: '*', element: <App /> }])" "createHashRouter([{ path: '*', element: <App /> }])"
mutate sort-dropped notes \
  $A ".sort((a, b) => (a.n.createdAt < b.n.createdAt ? -1 : a.n.createdAt > b.n.createdAt ? 1 : a.i - b.i))" ""
mutate filter-case-sensitive notes-filter \
  $A "return value.toLowerCase().indexOf(query.toLowerCase()) > -1;" "return value.indexOf(query) > -1;"
mutate filter-skips-new note-create-filtered \
  $A "if (!isMatch(query.current, note.title)) setHiddenIds" "if (false) setHiddenIds"
mutate enter-ignored note-create-enter \
  $A "if (e.key === 'Enter') create();" "if (e.key === 'Enter') return;"
mutate blank-not-trimmed note-create-blank \
  $A "const input = newTitle.trim();" "const input = newTitle;"
mutate input-not-cleared note-create-click \
  $A "    setNewTitle('');
    if (!input) return;" "    if (!input) return;"
mutate new-note-prepended note-create-enter \
  $A "setNotes((list) => [...list, note]);" "setNotes((list) => [note, ...list]);"
mutate blur-not-saving note-edit-save \
  $A "onBlur={save} " ""
mutate save-not-sent notes-after-edit \
  $A "    saveNote(next).then((saved) => setNotes((list) => list.map((n) => (n.id === id ? saved : n))));" ""
mutate markdown-as-text note-view \
  $A '<div id="pane-text" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(converter.makeHtml(note.text)) }} />' '<div id="pane-text">{DOMPurify.sanitize(converter.makeHtml(note.text))}</div>'
mutate nav-active-wrong note-edit \
  $A "    if (action === 'view' || action === 'edit') setNavActive(action);
    setRegion('note');" "    if (action === 'view' || action === 'edit') setNavActive('view');
    setRegion('note');"
mutate missing-note-shown note-missing \
  $A "    if (!notesRef.current.some((n) => n.id === id)) {" "    if (false) {"
mutate bad-action-falls-back note-bad-action \
  $A "    setNoteView({ id, pane: action, key: viewKey.current });" "    setNoteView({ id, pane: action === 'edit' ? 'edit' : 'view', key: viewKey.current });"
mutate catch-all-list unknown-route \
  $A "    if (!m) return;" "    if (!m) {
      setRegion('notes');
      return;
    }"
mutate delete-row-stays note-delete-list \
  $A "    setNotes((list) => list.filter((n) => n.id !== id));" ""
mutate delete-stays-on-note note-delete-nav \
  $A "                navigate('/', { replace: true });" ""
mutate textarea-rows note-edit \
  $A "rows={15}" "rows={10}"
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\tconsole\n'; cat "$work/mutants/results.tsv"
