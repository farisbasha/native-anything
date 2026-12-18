<?php

// The original connects with mysqli: charset utf8 (utf8_general_ci), stricton false (its init command removes the strict
// modes from the server's sql_mode, nothing else), every value fetched as a string.
return [
    'default' => 'mysql',
    'connections' => [
        'mysql' => [
            'driver' => 'mysql',
            'host' => env('DB_HOSTNAME', '127.0.0.1'),
            'port' => env('DB_PORT', '3306'),
            'database' => env('DB_DATABASE', 'ip'),
            'username' => env('DB_USERNAME', 'ip'),
            'password' => env('DB_PASSWORD', 'ip'),
            'unix_socket' => '',
            'charset' => 'utf8',
            'collation' => 'utf8_general_ci',
            'prefix' => '',
            'prefix_indexes' => true,
            'strict' => null,
            'timezone' => null,
            'engine' => null,
            'options' => [
                PDO::ATTR_STRINGIFY_FETCHES => true,
                PDO::MYSQL_ATTR_INIT_COMMAND => 'SET SESSION sql_mode = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(@@sql_mode, '
                    .'"STRICT_ALL_TABLES,", ""), ",STRICT_ALL_TABLES", ""), "STRICT_ALL_TABLES", ""), "STRICT_TRANS_TABLES,", ""), '
                    .'",STRICT_TRANS_TABLES", ""), "STRICT_TRANS_TABLES", "")',
            ],
        ],
    ],
    'migrations' => ['table' => 'migrations', 'update_date_on_publish' => true],
];
