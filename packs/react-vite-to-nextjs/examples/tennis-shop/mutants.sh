#!/usr/bin/env bash
# Seed four defects, one at a time, into a copy of the Next.js port and judge each the way the proof does: built by
# build-port.sh, served by `next start`, captured twice with capture.sh, compared with compare.sh on the desktop viewport.
# Usage: RWA=... CHROME_BIN=... ./mutants.sh <workdir> <original-captures>
#   <original-captures>: the output of `capture.sh <this folder> <original-dist> original <dir>` (the proof's own original).
# Writes <workdir>/results.tsv: defect, then pass|fail per check: structure, pixel, console, without-javascript, and the states
# that fail. Run it on an idle machine; the mock API must not be running (each capture starts it).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../../../.." && pwd)"
work="$(mkdir -p "${1:?workdir}" && cd "$1" && pwd)"
orig="$(cd "${2:?original captures}" && pwd)"
export RWA="${RWA:?set RWA to dist/src/cli.js}"
# a pair folder of its own, with the states the defects touch
pair="$work/pair"
rm -rf "$pair" && mkdir -p "$pair"
cp -R "$here/mock-api" "$here/start-port.sh" "$pair/"
node -e '
const fs=require("fs");const [src,dst]=process.argv.slice(1);
const p=JSON.parse(fs.readFileSync(src+"/web-proof.json"));const f=JSON.parse(fs.readFileSync(src+"/flow.json"));
const keep=["home","order-details","not-found"];
f.states=f.states.filter((s)=>keep.includes(s.name));
p.devices=["desktop-1280"];p.pageChecks.withoutJavaScript=keep;
fs.writeFileSync(dst+"/flow.json",JSON.stringify(f));fs.writeFileSync(dst+"/web-proof.json",JSON.stringify(p));' "$here" "$pair"

: > "$work/results.tsv"
mutate() { # name, python code that edits the port copy (cwd = the copy)
  local name="$1" code="$2" d="$work/$1"
  rm -rf "$d" && mkdir -p "$d/src"
  (cd "$here/port" && tar c --exclude=node_modules --exclude=.next --exclude=./src/assets .) | tar x -C "$d/src"
  (cd "$d/src" && python3 -c "$code")
  bash "$here/build-port.sh" "$d/src" "$d/dist" > "$d/build.log" 2>&1
  bash "$root/scripts/web-proof/capture.sh" "$pair" "$d/dist" port "$d/captures" > "$d/capture.log" 2>&1
  bash "$root/scripts/web-proof/compare.sh" "$pair" "$orig" "$d/captures" "$d/judge" > "$d/judge.log" 2>&1
  python3 - "$name" "$d/judge/desktop-1280" <<'PY' | tee -a "$work/results.tsv"
import json, os, sys
name, d = sys.argv[1:3]
row, failed = [name], set()
for f in ("structural", "pixel", "console", "no-js"):
    states = json.load(open(os.path.join(d, f + ".json")))["states"]
    bad = [s for s, v in states.items() if v["verdict"] == "fail"]
    failed |= {f"{s} ({f})" for s in bad}
    row.append("fail" if bad else "pass")
print("\t".join(row + [", ".join(sorted(failed))]))
PY
  rm -rf "$d/src/node_modules" "$d/src/.next" "$d/dist"
}

# the loader's fetch moved into the browser: the settled page is the same, the server's HTML has no products
mutate loader-in-the-browser '
open("src/app/(shop)/page.jsx","w").write("""\"use client\";
import { useEffect, useState } from "react";
import { MainPage } from "../../views/MainPage/MainPage";

export default function Home() {
    const [products, setProducts] = useState(null);
    useEffect(() => {
        fetch(`${process.env.NEXT_PUBLIC_API_HOST}/products`).then((r) => r.json()).then(setProducts);
    }, []);
    return products ? <MainPage products={products} /> : null;
}
""")'
# text that differs between the server and the browser, hidden so that no pixel and no text on screen changes
mutate hydration-mismatch '
p="src/components/Footer/Footer.jsx"; s=open(p).read(); a="<p>Copyright 2024</p>"; assert a in s
open(p,"w").write(s.replace(a, a+"<span style={{ display: \"none\" }}>{typeof window === \"undefined\" ? \"server\" : \"browser\"}</span>"))'
# the element rules that the original kept in CSS Modules, not moved to a global file
mutate element-rules-dropped '
p="src/app/layout.jsx"; s=open(p).read(); a="import \"../styles/module-globals.css\";\n"; assert a in s
open(p,"w").write(s.replace(a,""))'
# no not-found.jsx: the built-in page of Next.js instead of the error element of React Router
mutate built-in-not-found '
import os; os.remove("src/app/not-found.jsx")'
