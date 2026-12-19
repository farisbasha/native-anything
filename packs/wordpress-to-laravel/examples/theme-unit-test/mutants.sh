#!/usr/bin/env bash
# Plants the web seeded defects (defects/web-defects.json, pre-registered in ../../proof/PREREG.md), one at a time, into a copy of
# the port and judges each the way the proof does: the original built and captured once, each copy built by build-port.sh
# (the content export of that one original, reused) and served by start-port.sh, captured twice with capture.sh and compared
# with compare.sh at both viewports, every state. Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> (the hosted workflow
# web-mutants.yml calls it). Writes <workdir>/mutants/results.tsv: defect, structural, pixel, console, the failing states; a
# baseline row (the port as it is) first, which must pass.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}/mutants" && cd "$1/mutants" && pwd)"
export RWA="${RWA:?set RWA to dist/src/cli.js}"
port_src="$here/port"
bash "$here/build-original.sh" "$work/original-dist" > "$work/build-original.log" 2>&1
bash "$root/scripts/web-proof/capture.sh" "$here" "$work/original-dist" original "$work/original-captures" > "$work/capture-original.log" 2>&1
: > "$work/results.tsv"
export RWA_ORIGINAL_DIST="$work/original-dist" RWA_PREPARED="$work/prepared"
judge() { # name dir
  local name="$1" d="$2"
  docker rmi -f rwa-wp-laravel >/dev/null 2>&1 || true
  bash "$here/build-port.sh" "$d/src" "$d/dist" > "$d/build.log" 2>&1
  bash "$root/scripts/web-proof/capture.sh" "$here" "$d/dist" port "$d/captures" > "$d/capture.log" 2>&1 || true
  bash "$root/scripts/web-proof/compare.sh" "$here" "$work/original-captures" "$d/captures" "$d/judge" > "$d/judge.log" 2>&1 || true
  for dev in galaxy-a22-5g desktop-1280; do
    for f in structural pixel console; do [ -f "$d/judge/$dev/$f.json" ] && cp "$d/judge/$dev/$f.json" "$work/cmp-$name-$dev-$f.json"; done
  done
  python3 - "$name" "$d/judge" <<'PY' | tee -a "$work/results.tsv"
import json, os, sys
name, d = sys.argv[1:3]
row, failed = [name], set()
for f in ("structural", "pixel", "console"):
    verdict = "pass"
    for dev in ("galaxy-a22-5g", "desktop-1280"):
        p = os.path.join(d, dev, f + ".json")
        if not os.path.exists(p):
            verdict = "error"; continue
        states = json.load(open(p))["states"]
        bad = [s for s, v in states.items() if v["verdict"] == "fail"]
        failed |= {f"{s} {dev} ({f})" for s in bad}
        if bad and verdict != "error": verdict = "fail"
    row.append(verdict)
print("\t".join(row + [", ".join(sorted(failed))]))
PY
  rm -rf "$d/src" "$d/dist"
}
copy_port() { rm -rf "$1" && mkdir -p "$1/src" && (cd "$port_src" && tar c --exclude=./vendor .) | tar x -C "$1/src"; }
copy_port "$work/baseline"
judge baseline "$work/baseline"
for id in $(node -e 'for (const d of require(process.argv[1])) console.log(d.id)' "$here/defects/web-defects.json"); do
  d="$work/$id"; copy_port "$d"
  node -e '
    const fs=require("fs");const [file,id,dir]=process.argv.slice(1);
    const m=require(file).find((x)=>x.id===id);const p=dir+"/"+m.file;const s=fs.readFileSync(p,"utf8");
    if (s.split(m.old).length!==2) { console.error("patch "+id+": the old text is not found once"); process.exit(1); }
    fs.writeFileSync(p,s.replace(m.old,m.new));' "$here/defects/web-defects.json" "$id" "$d/src"
  judge "$id" "$d"
done
