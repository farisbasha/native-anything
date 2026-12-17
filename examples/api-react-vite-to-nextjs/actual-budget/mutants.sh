#!/usr/bin/env bash
# Seeds defects into a copy of the port's overlay, one at a time, and judges each the way the proof does: built by
# build-port.sh, served by start-port.sh, captured twice by capture.sh, compared by compare.sh, at the desktop viewport, all 12
# states. Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> <original-captures> [defect ...]
#   <original-captures>: the original's captures of a proof run (capture.sh output, or captures/original of the run's artifact).
#   With no defect names, all of them run. Writes <workdir>/results.tsv: defect, then pass|fail per check (structure, pixel,
#   console) and the states that fail. A defect that stops the build is reported as "build-failed".
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
orig="$(cd "${2:?original captures}" && pwd)"
shift 2
export RWA="${RWA:?set RWA to dist/src/cli.js}"
proof="$root/packs/react-vite-to-nextjs/examples/actual-budget"
# a pair folder at the proof's depth (its paths are relative), desktop only
pair="$root/packs/react-vite-to-nextjs/examples/actual-budget-mutants"
rm -rf "$pair" && mkdir -p "$pair"
node -e '
const fs=require("fs");const [src,dst]=process.argv.slice(1);
const p=JSON.parse(fs.readFileSync(src+"/web-proof.json"));p.devices=["desktop-1280"];p.id+="-mutants";
fs.writeFileSync(dst+"/web-proof.json",JSON.stringify(p));' "$proof" "$pair"

# name -> python that edits the overlay copy (cwd = the copy: files/, patches/)
declare -A DEFECTS
DEFECTS[env-dev]='p="files/next.config.mjs";t=open(p).read();t=t.replace("DEV: false,","DEV: true,");open(p,"w").write(t)'
DEFECTS[globals-css-dropped]='p="files/app/layout.tsx";t=open(p).read();t=t.replace("import \x27./globals.css\x27;\n","");open(p,"w").write(t)'
DEFECTS[settings-outlet-dropped]='p="files/next/routes.tsx";t=open(p).read();t=t.replace("<RouteScope base=\"/settings\" outlet={children}>","<RouteScope base=\"/settings\">");open(p,"w").write(t)'
DEFECTS[reports-route-missing]='import shutil;shutil.rmtree("files/app/reports")'
DEFECTS[navlink-never-active]='p="files/next/react-router.tsx";t=open(p).read();i=t.index("const isActive = ");e=t.index(";",i)+1;t=t[:i]+"const isActive = false;"+t[e:];open(p,"w").write(t)'
DEFECTS[route-ranking-reversed]='p="files/next/react-router.tsx";t=open(p).read();t=t.replace("branch.score > best.branch.score","branch.score < best.branch.score");open(p,"w").write(t)'
DEFECTS[location-state-dropped]='p="files/next/react-router.tsx";t=open(p).read();t=t.replace("if (options.state !== undefined) stateByHref.set(href, options.state);","if (false) stateByHref.set(href, options.state);");open(p,"w").write(t)'
DEFECTS[search-params-dropped]='p="files/next/react-router.tsx";t=open(p).read();t=t.replace("const query = searchParams?.toString() ?? \x27\x27;","const query = \x27\x27;");open(p,"w").write(t)'
DEFECTS[hydration-mismatch]='p="files/app/client-root.tsx";t=open(p).read();t=t.replace("return <ActualRoot>{children}</ActualRoot>;","return (<><span hidden>{typeof window === \x27undefined\x27 ? \x27server\x27 : \x27browser\x27}</span><ActualRoot>{children}</ActualRoot></>);");open(p,"w").write(t)'
DEFECTS[prerendered-with-nonce]='p="files/app/layout.tsx";t=open(p).read();t=t.replace("export const dynamic = \x27force-dynamic\x27;","");open(p,"w").write(t)'
DEFECTS[engine-hash-wrong]='p="files/next.config.mjs";t=open(p).read();t=t.replace("REACT_APP_BACKEND_WORKER_HASH: process.env.REACT_APP_BACKEND_WORKER_HASH,","REACT_APP_BACKEND_WORKER_HASH: \x27stale\x27,");open(p,"w").write(t)'

names=("$@")
[ ${#names[@]} -gt 0 ] || names=(env-dev globals-css-dropped settings-outlet-dropped reports-route-missing navlink-never-active route-ranking-reversed location-state-dropped search-params-dropped hydration-mismatch prerendered-with-nonce engine-hash-wrong)
for name in "${names[@]}"; do
  code="${DEFECTS[$name]:?unknown defect $name}"
  d="$work/$name"
  rm -rf "$d" && mkdir -p "$d"
  cp -R "$here/port" "$d/overlay"
  before="$(cd "$d/overlay" && find . -type f -exec shasum {} + | sort | shasum)"
  (cd "$d/overlay" && python3 -c "$code")
  after="$(cd "$d/overlay" && find . -type f -exec shasum {} + | sort | shasum)"
  [ "$before" != "$after" ] || { echo "defect $name changed nothing" >&2; exit 1; }
  if ! bash "$here/build-port.sh" "$d/overlay" "$d/dist" > "$d/build.log" 2>&1; then
    printf '%s\tbuild-failed\t\t\t%s\n' "$name" "$(tail -1 "$d/build.log")" | tee -a "$work/results.tsv"
    continue
  fi
  bash "$root/scripts/web-proof/capture.sh" "$pair" "$d/dist" port "$d/captures" > "$d/capture.log" 2>&1 || true
  bash "$root/scripts/web-proof/compare.sh" "$pair" "$orig" "$d/captures" "$d/judge" > "$d/judge.log" 2>&1 || true
  python3 - "$name" "$d/judge/desktop-1280" <<'PY' | tee -a "$work/results.tsv"
import json, os, sys
name, d = sys.argv[1:3]
row, failed = [name], set()
for f in ("structural", "pixel", "console"):
    path = os.path.join(d, f + ".json")
    if not os.path.exists(path):
        row.append("missing"); continue
    states = json.load(open(path))["states"]
    bad = [s for s, v in states.items() if v["verdict"] == "fail"]
    failed |= {f"{s} ({f})" for s in bad}
    row.append("fail" if bad else "pass")
print("\t".join(row + [", ".join(sorted(failed))]))
PY
  rm -rf "$d/dist" "$d/overlay"
done
rm -rf "$pair"
