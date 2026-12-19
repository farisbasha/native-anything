#!/bin/sh
# Start of the original's container. The README's step 3 ("change the connection strings ... according to your
# development environment"): Web.config gets the rig's SQL Server ($HC_CONN). Then xsp4 serves the site on port 80,
# under the rig's frozen clock when $RWA_FAKETIME_LIB is set.
set -e
sed -i "s#connectionString=\"[^\"]*\"#connectionString=\"$HC_CONN\"#" /src/HomeCinema.Web/Web.config
[ "$1" = serve ] || exec "$@"
LD_PRELOAD=${RWA_FAKETIME_LIB:-} exec xsp4 --port 80 --address 0.0.0.0 --nonstop --root /src/HomeCinema.Web
