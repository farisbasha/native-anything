<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The original's Drizzle migration lib/db/migrations/0000_soft_the_anarchist.sql, column for column: `serial` keys, `timestamp`
 * without time zone defaulting to now(), the same unique and foreign-key constraint names. Checked with a schema-only
 * pg_dump of both databases (docs: packs/nextjs-to-laravel/mappings/data-and-schema.md).
 */
return new class extends Migration
{
    public function up(): void
    {
        // Laravel's timestamp() is timestamp(0) by default (a null precision falls back to it): it would drop the
        // milliseconds the original stores and returns in its JSON. Drizzle's `timestamp` has no precision.
        Schema::defaultTimePrecision(null);
        $now = fn (Blueprint $t, string $c) => $t->timestamp($c)->default(DB::raw('now()'));

        Schema::create('activity_logs', function (Blueprint $t) use ($now) {
            $t->increments('id');
            $t->integer('team_id');
            $t->integer('user_id')->nullable();
            $t->text('action');
            $now($t, 'timestamp');
            $t->string('ip_address', 45)->nullable();
        });
        Schema::create('invitations', function (Blueprint $t) use ($now) {
            $t->increments('id');
            $t->integer('team_id');
            $t->string('email', 255);
            $t->string('role', 50);
            $t->integer('invited_by');
            $now($t, 'invited_at');
            $t->string('status', 20)->default('pending');
        });
        Schema::create('team_members', function (Blueprint $t) use ($now) {
            $t->increments('id');
            $t->integer('user_id');
            $t->integer('team_id');
            $t->string('role', 50);
            $now($t, 'joined_at');
        });
        Schema::create('teams', function (Blueprint $t) use ($now) {
            $t->increments('id');
            $t->string('name', 100);
            $now($t, 'created_at');
            $now($t, 'updated_at');
            $t->text('stripe_customer_id')->nullable();
            $t->text('stripe_subscription_id')->nullable();
            $t->text('stripe_product_id')->nullable();
            $t->string('plan_name', 50)->nullable();
            $t->string('subscription_status', 20)->nullable();
            $t->unique('stripe_customer_id', 'teams_stripe_customer_id_unique');
            $t->unique('stripe_subscription_id', 'teams_stripe_subscription_id_unique');
        });
        Schema::create('users', function (Blueprint $t) use ($now) {
            $t->increments('id');
            $t->string('name', 100)->nullable();
            $t->string('email', 255);
            $t->text('password_hash');
            $t->string('role', 20)->default('member');
            $now($t, 'created_at');
            $now($t, 'updated_at');
            $t->timestamp('deleted_at')->nullable();
            $t->unique('email', 'users_email_unique');
        });
        foreach ([
            ['activity_logs', 'team_id', 'teams'], ['activity_logs', 'user_id', 'users'],
            ['invitations', 'team_id', 'teams'], ['invitations', 'invited_by', 'users'],
            ['team_members', 'user_id', 'users'], ['team_members', 'team_id', 'teams'],
        ] as [$table, $col, $ref]) {
            Schema::table($table, fn (Blueprint $t) => $t->foreign($col, "{$table}_{$col}_{$ref}_id_fk")->references('id')->on($ref)
                ->noActionOnDelete()->noActionOnUpdate());
        }
    }

    public function down(): void
    {
        foreach (['activity_logs', 'invitations', 'team_members', 'teams', 'users'] as $t) {
            DB::statement("DROP TABLE IF EXISTS \"$t\" CASCADE");
        }
    }
};
