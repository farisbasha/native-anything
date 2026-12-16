import type { Knex } from 'knex';

/**
 * The same tables and column names as the Django migrations (accounts 0001-0003, articles 0001-0004,
 * comments 0001, jwt_ninja 0001-0003) plus the fixture's `comments_comment.deleted_at`, so an existing Django
 * database can be adopted as is: every table is created only when it is missing. Not ported: Django's own
 * tables (auth, admin, contenttypes, sessions, django_migrations) and the unused password-reset machinery.
 * NOTE `accounts_user_followers.from_user_id` is the FOLLOWED user and `to_user_id` the follower (the M2M is
 * declared on the followed side: `profile.followers.add(request.user)`).
 * Order matters in one place: email's unique index is created before username's, so a registration that
 * clashes on both reports "email" first, as Django's table does.
 */
export async function up(db: Knex): Promise<void> {
  if (!(await db.schema.hasTable('accounts_user'))) {
    await db.schema.createTable('accounts_user', (t) => {
      t.bigIncrements('id');
      t.string('password', 128).notNullable();
      t.timestamp('last_login', { useTz: true }).nullable();
      t.boolean('is_superuser').notNullable();
      t.boolean('is_staff').notNullable();
      t.boolean('is_active').notNullable();
      t.timestamp('date_joined', { useTz: true }).notNullable();
      t.string('email', 254).notNullable().unique();
      t.string('username', 60).notNullable();
      t.text('bio').notNullable();
      t.string('image', 200).nullable();
    });
    await db.schema.alterTable('accounts_user', (t) => t.unique(['username']));
  }
  if (!(await db.schema.hasTable('accounts_user_followers'))) {
    await db.schema.createTable('accounts_user_followers', (t) => {
      t.bigIncrements('id');
      t.bigInteger('from_user_id').notNullable().references('accounts_user.id');
      t.bigInteger('to_user_id').notNullable().references('accounts_user.id');
      t.unique(['from_user_id', 'to_user_id']);
    });
  }
  if (!(await db.schema.hasTable('articles_tag'))) {
    await db.schema.createTable('articles_tag', (t) => {
      t.bigIncrements('id');
      t.string('name', 100).notNullable().unique();
    });
  }
  if (!(await db.schema.hasTable('articles_article'))) {
    await db.schema.createTable('articles_article', (t) => {
      t.bigIncrements('id');
      t.string('title', 150).notNullable();
      t.text('summary').notNullable();
      t.text('content').notNullable();
      t.timestamp('created', { useTz: true }).notNullable();
      t.timestamp('updated', { useTz: true }).notNullable();
      t.string('slug', 255).notNullable().unique();
      t.bigInteger('author_id').notNullable().references('accounts_user.id').index();
    });
  }
  if (!(await db.schema.hasTable('articles_article_tags'))) {
    await db.schema.createTable('articles_article_tags', (t) => {
      t.bigIncrements('id');
      t.bigInteger('article_id').notNullable().references('articles_article.id');
      t.bigInteger('tag_id').notNullable().references('articles_tag.id');
      t.unique(['article_id', 'tag_id']);
    });
  }
  if (!(await db.schema.hasTable('articles_article_favorites'))) {
    await db.schema.createTable('articles_article_favorites', (t) => {
      t.bigIncrements('id');
      t.bigInteger('article_id').notNullable().references('articles_article.id');
      t.bigInteger('user_id').notNullable().references('accounts_user.id');
      t.unique(['article_id', 'user_id']);
    });
  }
  if (!(await db.schema.hasTable('comments_comment'))) {
    await db.schema.createTable('comments_comment', (t) => {
      t.bigIncrements('id');
      t.text('content').notNullable();
      t.timestamp('created', { useTz: true }).notNullable();
      t.timestamp('updated', { useTz: true }).notNullable();
      t.bigInteger('article_id').notNullable().references('articles_article.id').index();
      t.bigInteger('author_id').notNullable().references('accounts_user.id').index();
      t.timestamp('deleted_at', { useTz: true }).nullable();
    });
  }
  if (!(await db.schema.hasTable('jwt_ninja_session'))) {
    await db.schema.createTable('jwt_ninja_session', (t) => {
      t.string('id', 43).primary();
      t.timestamp('created_at', { useTz: true }).notNullable();
      t.timestamp('updated_at', { useTz: true }).notNullable();
      t.timestamp('expired_at', { useTz: true }).nullable().index();
      t.specificType('ip_address', 'inet').nullable();
      t.jsonb('data').notNullable();
      t.bigInteger('user_id').notNullable().references('accounts_user.id').index();
      t.string('previous_refresh_jti', 43).nullable();
      t.string('refresh_jti', 43).nullable();
      t.timestamp('rotated_at', { useTz: true }).nullable();
      t.jsonb('location').nullable();
      t.text('user_agent').notNullable();
    });
  }
}

export async function down(db: Knex): Promise<void> {
  for (const t of [
    'jwt_ninja_session',
    'comments_comment',
    'articles_article_favorites',
    'articles_article_tags',
    'articles_article',
    'articles_tag',
    'accounts_user_followers',
    'accounts_user',
  ])
    await db.schema.dropTableIfExists(t);
}
