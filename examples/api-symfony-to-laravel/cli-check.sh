#!/bin/bash
# The console commands of PREREG.md: the same command lines on both sides against fresh copies of the original's data; compares
# the exit code, standard output, standard error and the users table after each one. Not part of the ledger proof (PREREG.md).
# Standard error is compared without the original's log records (its production logger also writes to STDERR: JSON lines and
# "hh:mm:ss LEVEL [console]" lines); they are log output, not the command's output.
# Usage: cli-check.sh   with OLD and NEW set to a command prefix that runs the original's `bin/console` / the port's
# `artisan` with DATABASE_URL / DB_DATABASE pointing at the file in $DB (the script exports DB). Default: the rig's images.
set -uo pipefail
work=$(mktemp -d)
SEED=${SEED:?path of the original data/database.sqlite}
OLD=${OLD:-docker run --rm -i -v $work:/w -e DATABASE_URL=sqlite:////w/db -e APP_ENV=prod -e APP_SECRET=x rwa-sl-old php bin/console}
NEW=${NEW:-docker run --rm -i -v $work:/w -e DB_DATABASE=/w/db -e RWA_SEED_DB=/w/seed rwa-sl-new php artisan}
cases=(
  "app:list-users"
  "app:add-user anna_admin secret12 anna@example.com Anna --admin"
  "app:add-user jane_admin secret12 other@example.com Jane"
  "app:add-user bob_user secret12 not-an-email Bob"
  "app:add-user bob_user short bob@example.com Bob"
  "app:add-user bob_user secret12 jane_admin@symfony.com Bob"
  "app:delete-user john_user"
  "app:delete-user nobody_here"
  "app:delete-user Bad-Name"
  "app:list-users --max-results=2"
)
users="select username, full_name, email, roles, substr(password,1,7) from symfony_demo_user order by username"
fail=0
for c in "${cases[@]}"; do
  for side in old new; do
    rm -f "$work/db" && cp "$SEED" "$work/seed"
    if [ $side = old ]; then cp "$SEED" "$work/db"; pre=$OLD; else (export DB=$work/db; eval "$NEW migrate:fresh --seed --force -q" >/dev/null); pre=$NEW; fi
    export DB=$work/db
    eval "$pre $c" > "$work/$side.out" 2> "$work/$side.err"; echo $? > "$work/$side.code"
    grep -v -E '^\{"message"|^[0-9]{2}:[0-9]{2}:[0-9]{2} [A-Z]+ +\[' "$work/$side.err" > "$work/$side.err2"; mv "$work/$side.err2" "$work/$side.err"
    sqlite3 "$work/db" "$users" > "$work/$side.users"
  done
  if cmp -s "$work/old.out" "$work/new.out" && cmp -s "$work/old.err" "$work/new.err" && cmp -s "$work/old.code" "$work/new.code" && cmp -s "$work/old.users" "$work/new.users"; then
    echo "same  exit $(cat "$work/old.code")  $c"
  else
    fail=1; echo "DIFF  exit $(cat "$work/old.code")/$(cat "$work/new.code")  $c"; diff "$work/old.out" "$work/new.out" | head -8; diff "$work/old.err" "$work/new.err" | head -8; diff "$work/old.users" "$work/new.users" | head -4
  fi
done
rm -rf "$work"
exit $fail
