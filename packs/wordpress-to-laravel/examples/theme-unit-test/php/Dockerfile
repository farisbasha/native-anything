# The Laravel port of the Theme Unit Test site on Apache with mod_php: the official php:8.3-apache image, the same image family
# WordPress's official image is built on, so the web server's own behaviour (mod_deflate with Debian's types and its Vary header,
# Accept-Ranges and ETag on files) is the original's. Build context: the port folder after prepare-port.sh filled content/ and
# public/; named context `conf`: this folder (site.conf). Pinned by digest (19 Dec 2026).
ARG PHP_IMAGE=mirror.gcr.io/library/php:8.3-apache@sha256:fbaa7a681182819711b6b1966fd9a080aad83071e8fcd6a440da35ae6833edea
FROM ${PHP_IMAGE}
# intl: names are ordered with ICU's collation (rule templates.05); unzip: Composer's downloads
RUN apt-get update \
 && apt-get install -y --no-install-recommends libicu-dev unzip \
 && docker-php-ext-install -j"$(nproc)" intl \
 && docker-php-ext-enable opcache \
 && rm -rf /var/lib/apt/lists/* \
 && a2enmod rewrite
COPY --from=mirror.gcr.io/library/composer:2@sha256:872f2298b722b665f5f3e6d8589d77fdc37f509da946e6835e59d08b86d0f9d6 /usr/bin/composer /usr/bin/composer
COPY --from=conf site.conf /etc/apache2/sites-available/000-default.conf
RUN printf 'opcache.enable=1\nopcache.validate_timestamps=0\nmemory_limit=256M\nexpose_php=On\ndate.timezone=UTC\n' > /usr/local/etc/php/conf.d/rwa.ini
ENV COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_NO_INTERACTION=1 APP_ENV=production APP_DEBUG=false \
    APP_KEY=base64:cndhLXRoZW1lLXVuaXQtdGVzdC1wcm9vZi1rZXktMzI= LOG_CHANNEL=stderr \
    SESSION_DRIVER=array CACHE_STORE=array
ARG SITE_URL=http://127.0.0.1:18110
ENV SITE_URL=${SITE_URL}
WORKDIR /var/www/app
COPY composer.json composer.lock ./
ARG RWA_FRESH=0
RUN if [ "$RWA_FRESH" = 1 ]; then composer update --no-dev --no-scripts --no-autoloader --no-progress; \
    else composer install --no-dev --no-scripts --no-autoloader --no-progress; fi
COPY . .
RUN composer dump-autoload --no-dev --classmap-authoritative \
 && php artisan wp:compile \
 && php artisan view:cache \
 && chown -R www-data:www-data storage bootstrap/cache
