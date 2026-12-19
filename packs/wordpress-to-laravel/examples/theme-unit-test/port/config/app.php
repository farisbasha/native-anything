<?php

return [
    'name' => 'Theme Unit Test',
    'env' => env('APP_ENV', 'production'),
    'debug' => (bool) env('APP_DEBUG', false),
    // the site keeps the original's address (a real move keeps the domain); every link and Location is written with it
    'url' => env('SITE_URL', 'http://127.0.0.1:18110'),
    'timezone' => 'UTC',
    'locale' => 'en',
    'fallback_locale' => 'en',
    'cipher' => 'AES-256-CBC',
    'key' => env('APP_KEY'),
    'maintenance' => ['driver' => 'file'],
];
