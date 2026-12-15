#!/bin/sh
# Fresh schema on every container start (the rig recreates the container to reset), then serve.
set -e
php artisan migrate:fresh --force >/dev/null
exec php -S "0.0.0.0:${PORT:-18101}" -t public public/index.php
