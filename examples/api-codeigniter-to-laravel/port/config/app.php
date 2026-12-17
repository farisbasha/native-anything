<?php

// The port reads the original's environment (orig/env.sh) with the defaults of the original's ipconfig.php after its setup.
return [
    'name' => 'InvoicePlane',
    'env' => 'production',
    'debug' => env('ENABLE_DEBUG', 'false') === 'true',
    'url' => env('IP_URL', 'http://localhost'),
    'timezone' => 'UTC',
    'locale' => 'en',
    'fallback_locale' => 'en',
    'faker_locale' => 'en_US',
    'cipher' => 'AES-256-CBC',
    'key' => env('ENCRYPTION_KEY'),
    'previous_keys' => [],
    'maintenance' => ['driver' => 'file'],
];
