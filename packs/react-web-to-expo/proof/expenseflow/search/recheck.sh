#!/bin/bash
cd ~/rwa-expogate7/s11c
while read n; do d=${n//\//__}
 mapfile -t s < <(find "$d" -path '*/node_modules' -prune -o \( -name '*.jsx' -o -name '*.tsx' -o -name '*.js' -o -name '*.ts' \) -print | grep -v -E '\.d\.ts|config\.|/public/|\.test\.')
 dlg=$(grep -liE "overlay|popup|aria-modal|showModal|fixed inset-0|position: ?.fixed|Drawer|Sheet|Dialog|modal" "${s[@]}" 2>/dev/null | wc -l)
 rt=$(grep -hoE "path=|path: *['\"]|createFileRoute|<Route " "${s[@]}" 2>/dev/null | wc -l)
 rfiles=$(find "$d" -path '*/node_modules' -prune -o -path '*/routes/*' -name '*.tsx' -print -o -path '*/app/*' -name 'page.*' -print 2>/dev/null | wc -l)
 be=$(grep -lE "fetch\(|axios|VITE_API|API_URL|baseURL|supabase|firebase|graphql|apollo|trpc" "${s[@]}" 2>/dev/null | wc -l)
 ls=$(grep -lE "localStorage" "${s[@]}" 2>/dev/null | wc -l)
 lang=$(grep -oE 'lang="[a-zA-Z-]+"' "$d/index.html" 2>/dev/null | head -1)
 echo "$n dlg=$dlg routes=$rt routefiles=$rfiles backendfiles=$be lsfiles=$ls $lang"
done < "$1"
