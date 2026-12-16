import type { Knex } from 'knex';

/**
 * Same tables and column names as the Laravel migrations (users, author_follower, articles, comments,
 * tags, article_tag, article_favorite), so an existing Laravel database can be adopted as is.
 * Not ported: personal_access_tokens (Sanctum, unused), failed_jobs, password_resets.
 * NOTE the Laravel naming: in author_follower, `author_id` is the user who follows and `follower_id`
 * the user being followed (the Eloquent relations are named the other way round).
 */
export async function up(db: Knex): Promise<void> {
  await db.schema.createTable('users', (t) => {
    t.bigIncrements('id');
    t.string('name').nullable();
    t.string('email').notNullable().unique();
    t.timestamp('email_verified_at', { precision: 0, useTz: false }).nullable();
    t.string('password').notNullable();
    t.string('remember_token', 100).nullable();
    t.timestamp('created_at', { precision: 0, useTz: false }).nullable();
    t.timestamp('updated_at', { precision: 0, useTz: false }).nullable();
    t.string('username').notNullable().unique();
    t.text('bio').nullable();
    t.text('image').nullable();
  });
  await db.schema.createTable('author_follower', (t) => {
    t.bigInteger('author_id').notNullable().references('users.id').onDelete('CASCADE');
    t.bigInteger('follower_id').notNullable().references('users.id').onDelete('CASCADE');
    t.unique(['author_id', 'follower_id']);
  });
  await db.schema.createTable('articles', (t) => {
    t.bigIncrements('id');
    t.bigInteger('author_id').notNullable().references('users.id').onDelete('CASCADE');
    t.string('slug').notNullable().unique();
    t.string('title').notNullable();
    t.string('description', 510).notNullable();
    t.text('body').notNullable();
    t.timestamp('created_at', { precision: 0, useTz: false }).nullable();
    t.timestamp('updated_at', { precision: 0, useTz: false }).nullable();
  });
  await db.schema.createTable('comments', (t) => {
    t.bigIncrements('id');
    t.bigInteger('article_id').notNullable().references('articles.id').onDelete('CASCADE');
    t.bigInteger('author_id').notNullable().references('users.id').onDelete('CASCADE');
    t.text('body').notNullable();
    t.timestamp('created_at', { precision: 0, useTz: false }).nullable();
    t.timestamp('updated_at', { precision: 0, useTz: false }).nullable();
    t.timestamp('deleted_at', { precision: 0, useTz: false }).nullable(); // soft deletes
  });
  await db.schema.createTable('tags', (t) => {
    t.bigIncrements('id');
    t.string('name').notNullable().unique();
    t.timestamp('created_at', { precision: 0, useTz: false }).nullable();
    t.timestamp('updated_at', { precision: 0, useTz: false }).nullable();
  });
  await db.schema.createTable('article_tag', (t) => {
    t.bigInteger('article_id').notNullable().references('articles.id').onDelete('CASCADE');
    t.bigInteger('tag_id').notNullable().references('tags.id').onDelete('CASCADE');
    t.unique(['article_id', 'tag_id']);
  });
  await db.schema.createTable('article_favorite', (t) => {
    t.bigInteger('article_id').notNullable().references('articles.id').onDelete('CASCADE');
    t.bigInteger('user_id').notNullable().references('users.id').onDelete('CASCADE');
    t.unique(['article_id', 'user_id']);
  });
}

export async function down(db: Knex): Promise<void> {
  for (const t of ['article_favorite', 'article_tag', 'tags', 'comments', 'articles', 'author_follower', 'users'])
    await db.schema.dropTableIfExists(t);
}
