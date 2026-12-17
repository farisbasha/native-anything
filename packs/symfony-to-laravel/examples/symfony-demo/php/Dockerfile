# One PHP runtime for both sides of the proof (same PHP, same ICU, so dates and plurals format the same way).
# Used by build-original.sh, build-port.sh and both start scripts. Nothing of either application is baked in.
# Base images pinned by digest (17 Dec 2026): both sides, in every job, start from the same bytes. apt packages come from the
# bookworm archive of the build day; the PHP and ICU versions used are printed by `php -v` / `php -r 'echo INTL_ICU_VERSION;'` in the logs.
FROM mirror.gcr.io/library/php:8.3-cli-bookworm@sha256:ab657f49471efd8ec265ce14ee20a855e19aee3f3ed3c55910528dab9fa3ffd8
RUN apt-get update \
 && apt-get install -y --no-install-recommends libicu-dev libzip-dev unzip git sqlite3 faketime \
 && docker-php-ext-install -j"$(nproc)" intl zip opcache \
 && rm -rf /var/lib/apt/lists/*
COPY --from=mirror.gcr.io/library/composer:2@sha256:872f2298b722b665f5f3e6d8589d77fdc37f509da946e6835e59d08b86d0f9d6 /usr/bin/composer /usr/bin/composer
RUN printf 'memory_limit=512M\nopcache.enable_cli=1\nvariables_order=EGPCS\ndate.timezone=UTC\n' > /usr/local/etc/php/conf.d/rwa.ini
ENV COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_NO_INTERACTION=1 TZ=UTC
# A frozen server clock on both sides (the browser's clock is frozen by the capture): pages that print "now" (a new post's
# date, the footer year) then render the same on every run. Switched on by the start scripts (LD_PRELOAD, FAKETIME).
ENV RWA_FAKETIME_LIB=/usr/lib/x86_64-linux-gnu/faketime/libfaketime.so.1
