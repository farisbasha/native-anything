# Theme Unit Test: WordPress 7.2 to Laravel 13

The web proof of `wordpress-to-laravel` (pre-registered in [../../proof/PREREG.md](../../proof/PREREG.md)): the WordPress
Theme Unit Test site of `packs/wordpress-to-nextjs` (the same original, pins, address list and flow) against its Laravel port in
[port/](port/) (GPL-2.0-or-later, see its LICENSE). The API proof of every old address is
[examples/api-wordpress-to-laravel](../../../../examples/api-wordpress-to-laravel); both judge the same port.

- `build-original.sh`, `start-original.sh`: call wordpress-to-nextjs's scripts (WordPress, MariaDB, WP-CLI in pinned containers).
- `build-port.sh`: runs wordpress-to-nextjs's `prepare-port.sh` (the content export of a fresh build of the original, the uploads,
  the pinned theme's and WordPress's CSS and scripts) into a copy of `port/`, then builds the image of `php/Dockerfile`
  (php:8.3-apache by digest, Composer install from the lock file, `php artisan wp:compile` and `view:cache`).
- `start-port.sh`: loads the image and serves the port on the given port, in the foreground.
- `api-config.mjs`: writes `addresses.api.json` from wordpress-to-nextjs's config (the second side's name and the title change).

Everything is built and run on GitHub-hosted runners (Docker): `Web proof (hosted)` and `API proof (hosted)` with
`pair: wordpress-to-laravel`. Locally, with Docker, Node 22 and a built `rwa`:

```bash
packs/wordpress-to-laravel/examples/theme-unit-test/build-port.sh packs/wordpress-to-laravel/examples/theme-unit-test/port /tmp/wpl
scripts/api-proof/run.sh examples/api-wordpress-to-laravel out
```
