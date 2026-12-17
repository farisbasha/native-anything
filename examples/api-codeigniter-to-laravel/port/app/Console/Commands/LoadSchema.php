<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Loads the original's schema (database/schema/mysql-schema.sql) into the configured, empty database: the tables, columns,
 * defaults and indexes of the original exactly, and no other table (no `migrations` table, which `migrate` would add and the
 * schema comparison would count).
 */
final class LoadSchema extends Command
{
    protected $signature = 'ip:schema';

    protected $description = "Create the original's tables from database/schema/mysql-schema.sql";

    public function handle(): int
    {
        $sql = file_get_contents(database_path('schema/mysql-schema.sql'));
        $sql = preg_replace('/^--.*$/m', '', $sql);
        $count = 0;
        foreach (array_filter(array_map('trim', explode(";\n", $sql))) as $statement) {
            DB::unprepared($statement);
            $count++;
        }
        $this->components->info("{$count} tables created.");

        return self::SUCCESS;
    }
}
