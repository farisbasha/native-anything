#!/usr/bin/env bash
# Plants defects, one at a time, into a copy of the React port, builds it with the proof's own build-port.sh, captures the states
# each one touches with the proof's flow steps (the mock reset before each capture), and judges it three ways against the original
# captured twice by gate.sh: structure, default pixel, strict pixel at the noise floor. A control row (the port unchanged, built and
# judged the same way) must pass all three; without it a "caught" may be a broken build.
# The mock keeps what the flow writes, so a state is only comparable after the same writing states ran before it: each defect's
# state list includes the earlier writing states of the flow (add-done before edit-done and delete-done), run in flow order.
# On macOS port 5000 is AirPlay: run with MOCK_PORT=<free port> and a CHROME_BIN that maps localhost:5000 to it (see PORT-LOG).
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
node "$here/mock-api/server.mjs" "${MOCK_PORT:-5000}" >/dev/null & mock=$!
trap 'kill $mock' EXIT
sleep 1

verdict() {
  python3 -c 'import json,sys; d=json.load(sys.stdin)["states"]; print("error" if any(v.get("notCaptured") and v.get("notLoaded")!="port" for v in d.values()) else "blank" if any(v.get("notCaptured") for v in d.values()) else "fail" if any(v["verdict"]=="fail" for v in d.values()) else "pass")' || echo error
}

mutate() { # name, "state1 state2", file, text to find, replacement
  local name="$1" states="$2" file="$3" from="$4" to="$5" dir="$work/mutants/$1"
  # ONLY="a b": run just those rows and append them to results.tsv
  if [ -n "${ONLY:-}" ] && [[ " $ONLY " != *" $name "* ]]; then return 0; fi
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
  cp -R "$here/port/public" "$dir/src/public"
  # the same steps as the port's own build (package.json "build"), the stylesheets already fetched
  (cd "$dir/src" && npx tsc --noEmit -p . >/dev/null && npx vite build >/dev/null && npx vite build --ssr src/prerender.tsx --outDir dist-ssr >/dev/null && node scripts/prerender.mjs)
  rm -rf "$dir/dist" && cp -R "$dir/src/dist" "$dir/dist"
  mkdir -p "$dir/dist/img" && cp "$here/placeholders/icon-hcm.png" "$dir/dist/img/" && "$here/placeholders/apply.sh" "$dir/dist/img"
  # shellcheck disable=SC2086
  subflow "$dir/flow.json" $states
  MOCK_PORT="${MOCK_PORT:-5000}" "$here/reset.sh" port
  node "$RWA" web capture "$dir/dist" --flow "$dir/flow.json" --device "$device" --out "$dir/out" >/dev/null 2>&1 || true
  local s p q
  # each report goes to a file: the CLI exits non-zero on a failing state, and a large report piped to the next command is cut
  # short when it exits (seen: an 82 KB structural report read as "error")
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --noise "$orig/original-a,$orig/original-b" --json >"$dir/structural.json" 2>/dev/null || true
  s=$(verdict <"$dir/structural.json" || true)
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --tolerant --json >"$dir/pixel-default.json" 2>/dev/null || true
  p=$(verdict <"$dir/pixel-default.json" || true)
  node "$RWA" web compare "$orig/original-a" "$dir/out" --flow "$dir/flow.json" --pixel --device "$device" --noise "$orig/original-a,$orig/original-b" --json >"$dir/pixel-strict.json" 2>/dev/null || true
  q=$(verdict <"$dir/pixel-strict.json" || true)
  printf '%s\t%s\t%s\t%s\t%s\n' "$name" "$states" "$s" "$p" "$q" | tee -a "$work/mutants/results.tsv"
}


[ -n "${ONLY:-}" ] || : > "$work/mutants/results.tsv"
# control: the port unchanged, over the list, the modal and the add, update and delete path
mutate control-unchanged "start all-employees add-open add-done edit-open edit-done delete-done" src/main.tsx "hydrateRoot(document.body, <EmpAdmin />);" "hydrateRoot(document.body, <EmpAdmin />);"
# ---- looks
mutate header-text-changed all-employees src/App.tsx "<th>First Name</th>" "<th>First name</th>"
mutate modal-title-changed add-open src/App.tsx "useState('Add Employee Details:')" "useState('Add Employee:')"
mutate pager-active-lost all-employees src/Pagination.tsx 'className="paginationjs-page J-paginationjs-page active"' 'className="paginationjs-page J-paginationjs-page"'
# ---- behaviour: only a scripted step shows them
mutate modal-no-backdrop add-open src/App.tsx "{modalOpen && <div className=\"modal-backdrop fade in\" />}" ""
mutate modal-stays-open "add-done" src/App.tsx "        window.alert('Employee details added successfully...');
        setModal(!modalOpen);" "        window.alert('Employee details added successfully...');"
mutate list-not-sorted all-employees src/App.tsx "show([...data].sort(byId), 1);" "show([...data].reverse(), 1);"
mutate page-size-5 all-employees src/App.tsx "const PAGE_SIZE = 10;" "const PAGE_SIZE = 5;"
mutate page-2-ignored page-2 src/Pagination.tsx "        go(n);" "        void n;"
mutate search-ignores-name search-found src/App.tsx 'request<Emp[]>('"'"'GET'"'"', `/employee?first_name=${name}`)' 'request<Emp[]>('"'"'GET'"'"', '"'"'/employee'"'"')'
mutate no-records-missing search-none src/App.tsx "        setNoRecords({ hidden: false });" ""
mutate edit-not-filled edit-open src/App.tsx "      if (fields.firstName.current) fields.firstName.current.value = String(e.first_name);" ""
mutate update-no-reload "add-done edit-done" src/App.tsx "        setModal(!modalOpen);
        empList();" "        setModal(!modalOpen);"
mutate delete-keeps-row "add-done edit-done delete-done" src/App.tsx "        setTable((t) => (t ? { ...t, rows: t.rows.filter((e) => String(e.id) !== String(id)) } : t));" "        void id;"
mutate dropdown-ignored admin-menu src/App.tsx "    setMenuOpen((o) => !o);" ""
mutate phone-not-sent "add-done" src/App.tsx "      phone: fields.phone.current?.value ?? '',
    };" "      phone: '',
    };"
mutate delete-ignores-cancel "add-done edit-done delete-done" src/App.tsx "      if (window.confirm(\`Are you sure? Deleting Employee with ID: \${id}\`))
        setTable" "      window.confirm(\`Are you sure? Deleting Employee with ID: \${id}\`);
      setTable"
printf 'mutant\tstates\tstructural\tpixel-default\tpixel-strict\n'; cat "$work/mutants/results.tsv"
