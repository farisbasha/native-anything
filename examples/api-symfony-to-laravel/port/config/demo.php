<?php

return [
    // config/packages/framework.yaml enabled_locales
    'locales' => ['ar', 'bg', 'bn', 'bs', 'ca', 'cs', 'de', 'en', 'es', 'eu', 'fr', 'hr', 'id', 'it', 'ja', 'lt', 'ne', 'nl', 'pl', 'pt_BR', 'ro', 'ru', 'sl', 'sq', 'sr_Cyrl', 'sr_Latn', 'tr', 'uk', 'vi', 'zh_CN'],
    // config/services.yaml app.notifications.email_sender
    'email_sender' => 'anonymous@example.com',
    // %kernel.secret%: signs remember-me cookies and Live Component checksums, as in the original
    'secret' => env('APP_SECRET', 'rwa-proof-secret'),
];
