<?php

use App\Wp\Content;
use Illuminate\Support\Facades\Artisan;

// php artisan wp:compile: the content export (content/content.json) as a PHP array in bootstrap/cache/content.php, read once per
// request from OPcache instead of decoding the JSON each time.
Artisan::command('wp:compile', function (): void {
    $n = Content::compile();
    $this->info("compiled content.json: {$n} posts and pages");
})->purpose('Compile the content export into a PHP file');
