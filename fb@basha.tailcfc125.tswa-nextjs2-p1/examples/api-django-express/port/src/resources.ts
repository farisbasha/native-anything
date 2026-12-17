import type { Knex } from 'knex';
import type { ArticleRow, CommentRow, UserRow } from './models.js';

/** `ProfileSchema`: `bio` and `image` print `null` for an empty value. */
export const profileOut = (u: UserRow, following: boolean) => ({
  username: u.username,
  following,
  bio: u.bio || null,
  image: u.image || null,
});

/** `UserMineSchema` / `UserInPartialUpdateOutSchema` */
export const userOut = (u: Pick<UserRow, 'username' | 'email' | 'bio' | 'image'>, token: string) => ({
  username: u.username,
  email: u.email,
  bio: u.bio || null,
  image: u.image || null,
  token,
});

/** `Article.objects.with_favorites(user)`: the row plus `num_favorites` and `is_favorite`, one query */
export type ArticleX = ArticleRow & { num_favorites: number; is_favorite: boolean };
export const articleQuery = (db: Knex, viewerId: number | null) =>
  db<ArticleRow>('articles_article as a').select(
    'a.*',
    db.raw('(select count(*) from articles_article_favorites f where f.article_id = a.id)::int as num_favorites'),
    viewerId === null
      ? db.raw('false as is_favorite')
      : db.raw('exists (select 1 from articles_article_favorites f where f.article_id = a.id and f.user_id = ?) as is_favorite', [viewerId]),
  );

/** Python `sorted()` on strings compares code points */
const byCodePoint = (a: string, b: string): number => {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const d = (x[i] as string).codePointAt(0)! - (y[i] as string).codePointAt(0)!;
    if (d !== 0) return d;
  }
  return x.length - y.length;
};

export interface ArticleSource {
  row: ArticleX;
  /** the slug to print when it is not the stored one (a save recomputes it in memory) */
  slug?: string;
  updated?: string;
  tags?: string[];
}

/** `ArticleOutSchema` (or `ArticleListOutSchema` without `body`), authors, tags and `following` loaded in three queries */
export async function articlesOut(db: Knex, sources: ArticleSource[], viewerId: number | null, list: boolean) {
  if (sources.length === 0) return [];
  const articleIds = sources.map((s) => s.row.id);
  const authorIds = [...new Set(sources.map((s) => s.row.author_id))];
  const authors = new Map((await db<UserRow>('accounts_user').whereIn('id', authorIds)).map((u) => [u.id, u]));
  const tagRows = (await db('articles_article_tags as at')
    .join('articles_tag as t', 't.id', 'at.tag_id')
    .whereIn('at.article_id', articleIds)
    .select('at.article_id', 't.name')) as { article_id: number; name: string }[];
  const tags = new Map<number, string[]>();
  for (const t of tagRows) (tags.get(t.article_id) ?? tags.set(t.article_id, []).get(t.article_id)!).push(t.name);
  const followed = new Set<number>();
  if (viewerId !== null) {
    const rows = (await db('accounts_user_followers').where('to_user_id', viewerId).whereIn('from_user_id', authorIds).select('from_user_id')) as { from_user_id: number }[];
    for (const r of rows) followed.add(r.from_user_id);
  }
  return sources.map((s) => {
    const a = s.row;
    const out = {
      slug: s.slug ?? a.slug,
      title: a.title,
      description: a.summary,
      ...(list ? {} : { body: a.content }),
      createdAt: a.created,
      updatedAt: s.updated ?? a.updated,
      favorited: a.is_favorite,
      favoritesCount: a.num_favorites,
      author: profileOut(authors.get(a.author_id) as UserRow, followed.has(a.author_id)),
      tagList: (s.tags ?? tags.get(a.id) ?? []).slice().sort(byCodePoint),
    };
    return out;
  });
}

/** `CommentOutSchema` */
export const commentOut = (c: CommentRow, author: UserRow, following: boolean) => ({
  id: c.id,
  body: c.content,
  createdAt: c.created,
  updatedAt: c.updated,
  author: profileOut(author, following),
});
