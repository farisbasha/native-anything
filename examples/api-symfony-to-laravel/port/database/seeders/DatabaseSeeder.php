<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Loads the original's own data: the rows of its committed data/database.sqlite (RWA_SEED_DB, copied from the pinned checkout at
 * build time), ids included, so both applications start from the same rows and give new rows the same ids.
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $seed = env('RWA_SEED_DB', database_path('seed/database.sqlite'));
        if (! is_file($seed)) {
            throw new \RuntimeException("seed database not found: {$seed}");
        }
        DB::statement('ATTACH DATABASE ? AS seed', [$seed]);
        foreach (['symfony_demo_user', 'symfony_demo_tag', 'symfony_demo_post', 'symfony_demo_comment', 'symfony_demo_post_tag'] as $t) {
            DB::statement("INSERT INTO main.{$t} SELECT * FROM seed.{$t}");
        }
        DB::statement('DETACH DATABASE seed');
    }
}
