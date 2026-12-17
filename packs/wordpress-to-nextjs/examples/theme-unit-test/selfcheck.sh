#!/usr/bin/env bash
# SELF-CHECK BRANCH ONLY (never merged). Builds the original into <out>, serves it, lists every address (crawl.mjs + variants.php)
# and prints the list, the dropped links and a fingerprint of the build into the job log; with RWA set, also asks every address
# twice (rwa prove api, both sides pointed at this one original). Usage: selfcheck.sh <out> <label>
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$1"; label="$2"
"$here/site.sh" build "$out"
. "$here/pins.env"
echo "== [$label] fingerprint"
(cd "$out/wp-content/uploads" && find . -type f | LC_ALL=C sort | xargs sha256sum | sha256sum)
sed 's/),(/),\n(/g' "$out/db.sql" | grep -v "_transient\|^([0-9]*,.cron.\|admin_email_lifespan\|recently_activated\|theme_mods_\|\$wp\$2y" | sha256sum
"$here/site.sh" serve "$out" "$ORIGIN_PORT" > "$out.serve.log" 2>&1 & sp=$!
for i in $(seq 1 180); do curl -s -o /dev/null "$ORIGIN/" && break; sleep 1; done
work="$out.check"; mkdir -p "$work"; cp "$here/variants.php" "$work/"; chmod -R a+rwX "$work"
docker run --rm --user 33:33 --network rwa-wp-net --volumes-from rwa-wp-web -v "$work:/work" -e WORDPRESS_DB_HOST=rwa-wp-db \
  -e WORDPRESS_DB_USER=root -e WORDPRESS_DB_PASSWORD=rwa-wp-fixture-db-password -e WORDPRESS_DB_NAME=wordpress -e HOME=/tmp \
  "$CLI_IMAGE" wp --path=/var/www/html eval-file /work/variants.php /work/variants.json
node "$here/crawl.mjs" "$ORIGIN" "$work/urls.json" --variants "$work/variants.json"
echo "== [$label] urls.json sha256: $(sha256sum < "$work/urls.json")"
echo "== [$label] urls.json gzip base64 begin"; gzip -9c "$work/urls.json" | base64 -w0; echo; echo "== end"
echo "== [$label] dropped"; cat "$work/urls.dropped.json"
if [ -n "${RWA:-}" ]; then
  node "$here/api-config.mjs" "$work/urls.json" "$work/addresses.api.json" >/dev/null
  cp "$here/page-facts.mjs" "$work/"
  node "$here/selfcheck-proxy.mjs" 18111 "$ORIGIN_PORT" & px=$!
  RWA_OLD_URL=$ORIGIN RWA_NEW_URL=http://127.0.0.1:18111 node "$RWA" prove api --config "$work/addresses.api.json" --out "$work/api" 2>&1 | tail -25 || true
  kill "$px" || true
  echo "== [$label] api report"; node -e 'const r=require(process.argv[1]);console.log(JSON.stringify(r.summary))' "$work/api/proof-report.v0.json" || true
  echo "== [$label] api findings"; node -e 'const f=require(process.argv[1]);const a=Array.isArray(f)?f:(f.findings??[]);console.log("findings",a.length);for(const x of a.slice(0,20))console.log(x.severity,x.summary)' "$work/api/findings.json" || true
fi
kill "$sp"; wait "$sp" 2>/dev/null || true
