#!/usr/bin/env bash
# Plants the web seeded defects (defects/web-defects.json), one at a time, into a copy of the port and judges each the way the proof
# does: the original built and captured once, each copy built by build-port.sh and served by start-port.sh, captured twice with
# capture.sh and compared with compare.sh, desktop viewport, every state. Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir>
# (the hosted workflow web-mutants.yml calls it). Writes <workdir>/mutants/results.tsv: defect, structural, pixel, console, the
# failing states; and a baseline row (the port as it is) first, which must pass.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}/mutants" && cd "$1/mutants" && pwd)"
export RWA="${RWA:?set RWA to dist/src/cli.js}"
port_src="$(cd "$here/$(node -e 'console.log(require(process.argv[1]).portDir)' "$here/web-proof.json")" && pwd)"
pair="$work/pair"
rm -rf "$pair" && cp -R "$here" "$pair"
node -e 'const fs=require("fs");const f=process.argv[1]+"/web-proof.json";const p=JSON.parse(fs.readFileSync(f));p.devices=["desktop-1280"];fs.writeFileSync(f,JSON.stringify(p))' "$pair"
bash "$here/build-original.sh" "$work/original-dist" > "$work/build-original.log" 2>&1
bash "$root/scripts/web-proof/capture.sh" "$pair" "$work/original-dist" original "$work/original-captures" > "$work/capture-original.log" 2>&1
: > "$work/results.tsv"
judge() { # name dir
  local name="$1" d="$2"
  RWA_ORIGINAL_DIST="$work/original-dist" bash "$here/build-port.sh" "$d/src" "$d/dist" > "$d/build.log" 2>&1
  bash "$root/scripts/web-proof/capture.sh" "$pair" "$d/dist" port "$d/captures" > "$d/capture.log" 2>&1 || true
  bash "$root/scripts/web-proof/compare.sh" "$pair" "$work/original-captures" "$d/captures" "$d/judge" > "$d/judge.log" 2>&1 || true
  for f in structural pixel console; do [ -f "$d/judge/desktop-1280/$f.json" ] && cp "$d/judge/desktop-1280/$f.json" "$work/cmp-$name-$f.json"; done
  python3 - "$name" "$d/judge/desktop-1280" <<'PY' | tee -a "$work/results.tsv"
import json, os, sys
name, d = sys.argv[1:3]
row, failed = [name], set()
for f in ("structural", "pixel", "console"):
    p = os.path.join(d, f + ".json")
    if not os.path.exists(p):
        row.append("error"); continue
    states = json.load(open(p))["states"]
    bad = [s for s, v in states.items() if v["verdict"] == "fail"]
    failed |= {f"{s} ({f})" for s in bad}
    row.append("fail" if bad else "pass")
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
