#!/bin/bash
# fix-case.sh <solution-dir>: the original was written on Windows, where paths ignore case. For every <HintPath> of
# every project that does not exist as written (Microsoft.AspNet.Webpages.3.2.2 against the package folder
# Microsoft.AspNet.WebPages.3.2.2, System.Web.Webpages.dll against System.Web.WebPages.dll), add a symlink with the
# spelling the project uses. No file of the original is changed.
set -euo pipefail
cd "$1"
for proj in */*.csproj; do
  dir=$(cd "$(dirname "$proj")" && pwd)
  { grep -o "<HintPath>[^<]*</HintPath>" "$proj" || true; } | sed 's#</*HintPath>##g; s#\\#/#g' | while read -r rel; do
    target=$(realpath -m "$dir/$rel")
    [ -e "$target" ] && continue
    cur=/
    IFS=/ read -ra parts <<< "${target#/}"
    for part in "${parts[@]}"; do
      if [ ! -e "$cur$part" ]; then
        m=$(find "$cur" -maxdepth 1 -iname "$part" | head -n 1)
        [ -n "$m" ] || { echo "not found: $rel ($proj)"; break; }
        ln -s "$(basename "$m")" "$cur$part"
        echo "case link: $cur$part -> $(basename "$m")"
      fi
      cur="$cur$part/"
    done
  done
done
