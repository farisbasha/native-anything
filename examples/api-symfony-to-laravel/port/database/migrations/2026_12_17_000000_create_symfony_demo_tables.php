<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The schema of the original's Doctrine entities (src/Entity/*.php), table for table and column for column: same table names,
 * the same nullability, the same unique and plain indexes, the same foreign keys with their ON DELETE action. Doctrine creates an
 * index for every foreign key column and Laravel does not, so each one is declared here. Index names differ (Doctrine hashes them);
 * the database cannot tell, and the proof compares indexes by their columns and uniqueness.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('symfony_demo_user', function (Blueprint $table) {
            $table->id();
            $table->string('full_name');
            $table->string('username')->unique();
            $table->string('email')->unique();
            $table->string('password');
            $table->text('roles'); // Doctrine's JSON type is a text column in SQLite
        });

        Schema::create('symfony_demo_tag', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
        });

        Schema::create('symfony_demo_post', function (Blueprint $table) {
            $table->id();
            $table->foreignId('author_id')->index()->constrained('symfony_demo_user');
            $table->string('title');
            $table->string('slug');
            $table->string('summary');
            $table->text('content');
            $table->dateTime('published_at');
        });

        Schema::create('symfony_demo_comment', function (Blueprint $table) {
            $table->id();
            $table->foreignId('post_id')->index()->constrained('symfony_demo_post');
            $table->foreignId('author_id')->index()->constrained('symfony_demo_user');
            $table->text('content');
            $table->dateTime('published_at');
        });

        Schema::create('symfony_demo_post_tag', function (Blueprint $table) {
            $table->foreignId('post_id')->index()->constrained('symfony_demo_post')->cascadeOnDelete();
            $table->foreignId('tag_id')->index()->constrained('symfony_demo_tag')->cascadeOnDelete();
            $table->primary(['post_id', 'tag_id']);
        });
    }

    public function down(): void
    {
        foreach (['symfony_demo_post_tag', 'symfony_demo_comment', 'symfony_demo_post', 'symfony_demo_tag', 'symfony_demo_user'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
