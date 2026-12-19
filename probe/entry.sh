#!/bin/sh
# The README's step 3: point the connection string at this environment's SQL Server (HC_CONN).
set -e
sed -i "s#connectionString=\"[^\"]*\"#connectionString=\"$HC_CONN\"#" /src/HomeCinema.Web/Web.config
# diagnostics only (the probe): show the exception page
[ -n "${HC_DEBUG:-}" ] && sed -i 's#<httpRuntime targetFramework="4.5" />#<httpRuntime targetFramework="4.5" /><customErrors mode="Off" />#' /src/HomeCinema.Web/Web.config
exec "$@"
