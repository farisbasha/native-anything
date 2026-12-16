import type { Knex } from 'knex';
import { iso } from './db.js';
import { issue } from './jwt.js';
import type { ArticleRow, CommentRow, UserRow } from './models.js';

/** Laravel API Resources (app/Http/Resources/Api/*): plain functions returning the JSON shape. */
export interface Ctx {
  db: Knex;
  viewer: UserRow | null;
  secret: string;
  jwtExpiration: number;
}

export async function profile(c: Ctx, u: UserRow) {
  const base = { username: u.username, bio: u.bio, image: u.image };
  if (!c.viewer) return base;
  // `when($user !== null, ...)`: the key exists only for authenticated viewers
  const f = await c
    .db('author_follower')
    .where({ author_id: c.viewer.id, follower_id: u.id })
    .first('author_id');
  return { ...base, following: !!f };
}

export const user = (c: Ctx, u: UserRow) => ({
  username: u.username,
  bio: u.bio,
  image: u.image,
  email: u.email,
  token: issue(u.id, c.secret, c.jwtExpiration),
});

export async function article(c: Ctx, a: ArticleRow) {
  const tags = await c
    .db('tags')
    .join('article_tag', 'tags.id', 'article_tag.tag_id')
    .where('article_tag.article_id', a.id)
    .select('tags.name');
  const author = await c.db<UserRow>('users').where('id', a.author_id).first();
  const [{ n }] = await c.db('article_favorite').where('article_id', a.id).count({ n: '*' });
  const out: Record<string, unknown> = {
    slug: a.slug,
    title: a.title,
    description: a.description,
    body: a.body,
    tagList: tags.map((t) => t.name),
    createdAt: iso(a.created_at),
    updatedAt: iso(a.updated_at),
  };
  if (c.viewer) {
    const f = await c.db('article_favorite').where({ article_id: a.id, user_id: c.viewer.id }).first('article_id');
    out.favorited = !!f;
  }
  out.favoritesCount = Number(n);
  out.author = await profile(c, author as UserRow);
  return out;
}

export async function comment(c: Ctx, m: CommentRow) {
  const author = await c.db<UserRow>('users').where('id', m.author_id).first();
  return {
    id: m.id,
    createdAt: iso(m.created_at),
    updatedAt: iso(m.updated_at),
    body: m.body,
    author: await profile(c, author as UserRow),
  };
}
