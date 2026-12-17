#!/usr/bin/env bash
# The WordPress original of the theme-unit-test proof: WordPress, its database and WP-CLI in pinned containers, the Theme Unit
# Test content imported at a pinned commit, the Twenty Twenty-One theme from a hash-checked zip. Nothing here is copied into the
# repository: every input is fetched at its pin and checked (pins.env).
#
#   site.sh build <out>            install, import and freeze the site; writes <out>/db.sql and <out>/wp-content/ (themes, uploads)
#   site.sh serve <out> <port>     start the built site on 127.0.0.1:<port> in the foreground; SIGTERM stops and removes it
#   site.sh start <out>            start the built site at ORIGIN and return (site.sh down stops it)
#   site.sh export <out> <dest>    start the built site, write the content export (wp-export.php) to <dest>/content.json and copy
#                                  wp-content/uploads to <dest>/uploads; stops the site again
#   site.sh down                   remove every container and the network this script started
#
# The site answers at ORIGIN (pins.env) and nowhere else: WordPress writes its address into the content and redirects any
# other host to it. Both proofs run the original on that port.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
. "$HERE/pins.env"
P=${RWA_WP_PREFIX:-rwa-wp}
NET=$P-net
DB=$P-db
WEB=$P-web
DBPASS=rwa-wp-fixture-db-password
ADMINPASS=rwa-wp-fixture-admin-password

need() { command -v "$1" >/dev/null || { echo "site.sh needs $1" >&2; exit 2; }; }
need docker
need curl

fetch_checked() { # url sha256 dest
  [ -f "$3" ] && echo "$2  $3" | sha256sum -c --status - && return 0
  curl -fsSL --retry 3 -o "$3" "$1"
  echo "$2  $3" | sha256sum -c --status - || { echo "hash mismatch: $1" >&2; rm -f "$3"; exit 1; }
}

start_db() { # [sql file to load]
  docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null
  docker rm -f -v "$DB" >/dev/null 2>&1 || true
  docker run -d --name "$DB" --network "$NET" --tmpfs /var/lib/mysql -e MARIADB_ROOT_PASSWORD=$DBPASS \
    -e MARIADB_DATABASE=wordpress "$DB_IMAGE" --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci >/dev/null
  local i
  for i in $(seq 1 90); do
    docker exec "$DB" mariadb -uroot -p$DBPASS -e 'select 1' wordpress >/dev/null 2>&1 && break
    [ "$i" = 90 ] && { docker logs --tail 30 "$DB" >&2; echo "database did not start" >&2; exit 1; }
    sleep 1
  done
  if [ -n "${1:-}" ]; then docker exec -i "$DB" mariadb -uroot -p$DBPASS wordpress <"$1"; fi
}

web_env() { # sets WEB_ENV, the environment of the web container and of WP-CLI
  WEB_ENV=(-e "WORDPRESS_DB_HOST=$DB" -e WORDPRESS_DB_USER=root -e "WORDPRESS_DB_PASSWORD=$DBPASS" -e WORDPRESS_DB_NAME=wordpress
    -e "WORDPRESS_CONFIG_EXTRA=define('WP_HTTP_BLOCK_EXTERNAL', ${BLOCK_EXTERNAL:-true}); define('AUTOMATIC_UPDATER_DISABLED', true); define('WP_AUTO_UPDATE_CORE', false); define('DISABLE_WP_CRON', true); define('WP_ENVIRONMENT_TYPE', 'production');")
}

start_web() { # content-dir
  docker rm -f "$WEB" >/dev/null 2>&1 || true
  web_env
  docker run -d --name "$WEB" --network "$NET" -p "127.0.0.1:$SITE_PORT:80" "${WEB_ENV[@]}" \
    -v "$1/themes:/var/www/html/wp-content/themes" -v "$1/uploads:/var/www/html/wp-content/uploads" \
    -v "$1/plugins:/var/www/html/wp-content/plugins" "$WP_IMAGE" >/dev/null
  local i
  for i in $(seq 1 90); do
    curl -s -o /dev/null "http://127.0.0.1:$SITE_PORT/wp-includes/images/blank.gif" && return 0
    sleep 1
  done
  docker logs --tail 30 "$WEB" >&2
  echo "WordPress did not answer" >&2
  exit 1
}

wp() { # WP-CLI as the web server's user, on the web container's files and network
  web_env
  # RWA_WP_DNS: a resolver for a host whose Docker DNS does not resolve outside names (the import fetches the attachments)
  docker run --rm -i --user 33:33 --network "$NET" ${RWA_WP_DNS:+--dns "$RWA_WP_DNS"} --volumes-from "$WEB" "${WEB_ENV[@]}" -e HOME=/tmp \
    -v "$WORK:/work" "$CLI_IMAGE" wp --path=/var/www/html "$@"
}

case "${1:-}" in
  build)
    out=$(mkdir -p "${2:?out dir}" && cd "$2" && pwd)
    WORK=$out.work
    mkdir -p "$WORK" "$out/wp-content/themes" "$out/wp-content/uploads" "$out/wp-content/plugins"
    fetch_checked "$THEME_ZIP" "$THEME_SHA256" "$WORK/theme.zip"
    fetch_checked "$IMPORTER_ZIP" "$IMPORTER_SHA256" "$WORK/importer.zip"
    fetch_checked "$CONTENT_URL" "$CONTENT_SHA256" "$WORK/content.xml"
    (cd "$out/wp-content/themes" && rm -rf "$THEME" && unzip -q "$WORK/theme.zip")
    (cd "$out/wp-content/plugins" && rm -rf wordpress-importer && unzip -q "$WORK/importer.zip")
    chmod -R a+rwX "$out/wp-content" "$WORK"
    SITE_PORT=${SITE_PORT:-$ORIGIN_PORT}
    start_db
    start_web "$out/wp-content"
    wp core install --url="$ORIGIN" --title="$SITE_TITLE" --admin_user=admin --admin_password=$ADMINPASS \
      --admin_email=admin@example.test --skip-email >/dev/null
    # the image is the pinned release of WP_REPOSITORY (pins.env)
    v=$(wp core version); [ "$v" = "$WP_VERSION" ] || { echo "WordPress $v in the image, pins.env says $WP_VERSION" >&2; exit 1; }
    wp site empty --yes >/dev/null
    wp option update blogdescription "$SITE_TAGLINE" >/dev/null
    wp option update timezone_string UTC >/dev/null
    wp option update date_format 'F j, Y' >/dev/null
    wp option update time_format 'g:i a' >/dev/null
    wp option update posts_per_page 10 >/dev/null
    wp option update show_avatars 0 >/dev/null
    wp option update blog_public 1 >/dev/null
    wp rewrite structure "$PERMALINKS" >/dev/null
    wp plugin activate wordpress-importer >/dev/null
    wp theme activate "$THEME" >/dev/null
    # The importer fetches the 37 attachments from their WordPress.com addresses; the hashes are checked below.
    BLOCK_EXTERNAL=false wp import /work/content.xml --authors=create >"$WORK/import.log" 2>&1 || { tail -30 "$WORK/import.log" >&2; exit 1; }
    # The importer reports a media file it could not fetch and carries on: that is a failed build here.
    if grep -q 'Failed to import' "$WORK/import.log"; then grep 'Failed to import' "$WORK/import.log" >&2; exit 1; fi
    wp plugin deactivate wordpress-importer >/dev/null
    wp plugin uninstall wordpress-importer >/dev/null 2>&1 || true
    # Freeze what the import stamps with the clock (docs: PREREG.md, "Setup"): modification dates follow the publication dates,
    # and comments are closed (read-only after the move).
    wp db query "UPDATE wp_posts SET post_modified = post_date, post_modified_gmt = post_date_gmt;
      UPDATE wp_posts SET comment_status = 'closed', ping_status = 'closed';
      UPDATE wp_posts SET post_date = '2008-01-01 00:00:00', post_date_gmt = '2008-01-01 00:00:00', post_modified = '2008-01-01 00:00:00',
        post_modified_gmt = '2008-01-01 00:00:00' WHERE post_type = 'nav_menu_item';" >/dev/null
    # One gallery shuffles its pictures on every request ([gallery ... orderby="rand"], post 1031): no two answers of the original
    # match, so no port can. The shuffle is removed; the gallery keeps its pictures in the order the shortcode lists them.
    wp db query "UPDATE wp_posts SET post_content = REPLACE(post_content, ' orderby=\"rand\"', '') WHERE ID = 1031;" >/dev/null
    [ "$(wp db query "SELECT COUNT(*) FROM wp_posts WHERE post_content LIKE '%orderby=%rand%'" --skip-column-names)" = 0 ] || { echo "a shuffled gallery is left" >&2; exit 1; }
    # Terms of one taxonomy can share a name (two categories "Foo A", two tags "content περιεχόμενο"). WordPress lists a post's terms by
    # name, so two such terms swap places between requests. Every term whose name an older term (lower id) of its taxonomy already
    # has gets its slug added in brackets: "Foo A (foo-a-foo-parent)".
    wp db query "UPDATE wp_terms t JOIN wp_term_taxonomy x ON x.term_id = t.term_id
      JOIN (SELECT x2.taxonomy, BINARY t2.name AS n, MIN(t2.term_id) AS keep FROM wp_terms t2 JOIN wp_term_taxonomy x2 ON x2.term_id = t2.term_id
            GROUP BY x2.taxonomy, BINARY t2.name HAVING COUNT(*) > 1) d ON d.taxonomy = x.taxonomy AND d.n = BINARY t.name
      SET t.name = CONCAT(t.name, ' (', t.slug, ')') WHERE t.term_id <> d.keep;" >/dev/null
    shared=$(wp db query "SELECT x.taxonomy, t.name, GROUP_CONCAT(t.slug) FROM wp_terms t JOIN wp_term_taxonomy x USING (term_id)
      GROUP BY x.taxonomy, BINARY t.name HAVING COUNT(*) > 1" --skip-column-names)
    [ -z "$shared" ] || { echo "terms of one taxonomy share a name: $shared" >&2; exit 1; }
    wp menu location assign all-pages primary >/dev/null
    wp menu location assign social-menu footer >/dev/null
    wp rewrite flush --hard >/dev/null 2>&1 || wp rewrite flush >/dev/null
    wp cache flush >/dev/null || true
    wp transient delete --all >/dev/null || true
    # Every file in uploads/ (the 37 media files and the sizes WordPress made of them) must be the pinned bytes.
    (cd "$out/wp-content/uploads" && find . -type f | LC_ALL=C sort | xargs sha256sum) >"$WORK/uploads.sha256"
    got=$(sha256sum <"$WORK/uploads.sha256" | cut -d' ' -f1)
    if [ "$got" != "$UPLOADS_SHA256" ]; then
      echo "uploads/ differs from the pin: $got, pinned $UPLOADS_SHA256 (list: $WORK/uploads.sha256)" >&2
      exit 1
    fi
    docker exec "$DB" mariadb-dump -uroot -p$DBPASS --skip-dump-date --skip-comments --order-by-primary wordpress >"$out/db.sql"
    docker rm -f "$WEB" "$DB" >/dev/null
    # the containers wrote as the web server's user: give the files back to the caller
    docker run --rm --user 0 -v "$out:/o" -v "$WORK:/w" --entrypoint chown "$CLI_IMAGE" -R "$(id -u):$(id -g)" /o /w
    rm -rf "$out/wp-content/plugins/wordpress-importer"
    echo "built: $out (db.sql, wp-content)"
    ;;
  serve)
    out=$(cd "${2:?built dir}" && pwd)
    SITE_PORT=${3:?port}
    [ "$SITE_PORT" = "$ORIGIN_PORT" ] || { echo "the site answers only at $ORIGIN (port $ORIGIN_PORT), not on $SITE_PORT" >&2; exit 2; }
    trap 'docker rm -f "$WEB" "$DB" >/dev/null 2>&1; docker network rm "$NET" >/dev/null 2>&1; exit 0' TERM INT EXIT
    start_db "$out/db.sql"
    start_web "$out/wp-content"
    docker logs -f "$WEB" &
    wait
    ;;
  start)
    out=$(cd "${2:?built dir}" && pwd)
    SITE_PORT=$ORIGIN_PORT
    start_db "$out/db.sql"
    start_web "$out/wp-content"
    ;;
  export)
    out=$(cd "${2:?built dir}" && pwd)
    dest=$(mkdir -p "${3:?dest dir}" && cd "$3" && pwd)
    WORK=$dest
    SITE_PORT=$ORIGIN_PORT
    trap 'docker rm -f "$WEB" "$DB" >/dev/null 2>&1; docker network rm "$NET" >/dev/null 2>&1' EXIT
    start_db "$out/db.sql"
    start_web "$out/wp-content"
    cp "$HERE/../../snippets/wp-export.php" "$dest/wp-export.php"
    chmod a+rw "$dest" "$dest/wp-export.php"
    wp eval-file /work/wp-export.php /work/content.json
    # feeds: one fresh process per published post (see wp-export.php)
    for id in $(wp post list --post_type=post,page --post_status=publish --field=ID --format=ids); do
      wp eval-file /work/wp-export.php /work/content.json feeds "$id"
      # and once more after a post with blocks, which changes a classic post's paragraphs (see wp-export.php)
      wp eval-file /work/wp-export.php /work/content.json feeds "$id" after-blocks
    done
    rm -f "$dest/wp-export.php"
    # the content of each post as WordPress serves it on the post's own page (see the comment in the script)
    docker run --rm --user 0 -v "$dest:/d" --entrypoint chown "$CLI_IMAGE" -R "$(id -u):$(id -g)" /d
    node "$HERE/../../snippets/wp-content-from-pages.mjs" "$ORIGIN" "$dest/content.json"
    mkdir -p "$dest/uploads" && cp -R "$out/wp-content/uploads/." "$dest/uploads/"
    docker run --rm --user 0 -v "$dest:/d" --entrypoint chown "$CLI_IMAGE" -R "$(id -u):$(id -g)" /d
    echo "exported: $dest/content.json, $dest/uploads/"
    ;;
  down)
    docker rm -f "$WEB" "$DB" >/dev/null 2>&1 || true
    docker network rm "$NET" >/dev/null 2>&1 || true
    ;;
  *)
    sed -n '2,12p' "$0" >&2
    exit 2
    ;;
esac
