import type { Knex } from 'knex';
import { forbidden, notFound } from '../errors.js';
import type { ArticleRow } from '../models.js';
import { type ArticleX, articleQuery, articlesOut } from '../resources.js';
import { slugify, suffix } from '../slug.js';
import { Collector, intParam, jsonBody, parseArticleCreate, parseArticleUpdate, unprocessable } from '../validation.js';
import { htmlServerError } from '../errors.js';
import { isIntegrity, uniqueField } from './users.js';
import type { Route } from './registry.js';

const BIGINT_MAX = 9223372036854775807n;

/** `Article.save()`: the slug is recomputed from the title on every save; a taken one gets `-` and 8 hex characters */
async function slugFor(db: Knex, title: string, id: number | null): Promise<string> {
  const slug = slugify(title);
  const q = db('articles_article').where('slug', slug);
  if (id !== null) q.whereNot('id', id);
  return (await q.first('id')) ? `${slug}-${suffix()}` : slug;
}

/** `Tag.objects.get_or_create(name=name)`: one autocommit select, then an insert, per tag, outside any transaction */
async function tagIds(db: Knex, names: string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const name of names) {
    const found = (await db('articles_tag').where('name', name).first('id')) as { id: number } | undefined;
    if (found) ids.push(found.id);
    else {
      try {
        const [row] = (await db('articles_tag').insert({ name }).returning('id')) as { id: number }[];
        ids.push((row as { id: number }).id);
      } catch (err) {
        if (!isIntegrity(err)) throw err;
        ids.push(((await db('articles_tag').where('name', name).first('id')) as { id: number }).id);
      }
    }
  }
  return ids;
}

const setTags = async (trx: Knex, articleId: number, ids: number[]) => {
  await trx('articles_article_tags').where('article_id', articleId).delete();
  const unique = [...new Set(ids)];
  if (unique.length) await trx('articles_article_tags').insert(unique.map((tag_id) => ({ article_id: articleId, tag_id })));
};

/** `queryset[offset:offset + limit]`: a negative bound is an unhandled error (500), an empty slice is not */
function window(offset: number, limit: number): { offset: number; limit: number } {
  const stop = BigInt(offset) + BigInt(limit);
  if (offset < 0 || stop < 0n || BigInt(limit) > BIGINT_MAX || BigInt(offset) > BIGINT_MAX) throw htmlServerError();
  // a stop at or below the start is an empty slice: no query, but the count is still taken
  return { offset, limit: limit < 0 ? 0 : limit };
}

function pageParams(req: { query: Record<string, unknown> }, c: Collector) {
  const last = (v: unknown): string | undefined => (Array.isArray(v) ? (v[v.length - 1] as string) : (v as string | undefined));
  return {
    limit: intParam(c, 'limit', last(req.query.limit), 20),
    offset: intParam(c, 'offset', last(req.query.offset), 0),
    last,
  };
}

const articleById = async (db: Knex, id: number, viewerId: number | null) =>
  (await articleQuery(db, viewerId).where('a.id', id).first()) as ArticleX | undefined;

export const articlesRoutes: Route[] = [
  {
    method: 'POST',
    path: '/articles/:slug/favorite',
    auth: 'required',
    async handler({ req, user, deps }) {
      const a = (await articleQuery(deps.db, user!.id).where('a.slug', req.params.slug as string).first()) as ArticleX | undefined;
      if (!a) throw notFound('article');
      // `return 409, {...}` from a route that lists only 200 and 404 is an unhandled error in Ninja (500)
      if (await deps.db('articles_article_favorites').where({ article_id: a.id, user_id: user!.id }).first('id')) throw htmlServerError();
      await deps.db('articles_article_favorites').insert({ article_id: a.id, user_id: user!.id });
      const fresh = (await articleById(deps.db, a.id, user!.id)) as ArticleX;
      return { status: 200, body: { article: (await articlesOut(deps.db, [{ row: fresh }], user!.id, false))[0] } };
    },
  },
  {
    method: 'DELETE',
    path: '/articles/:slug/favorite',
    auth: 'required',
    async handler({ req, user, deps }) {
      const a = (await articleQuery(deps.db, user!.id).where('a.slug', req.params.slug as string).first()) as ArticleX | undefined;
      if (!a) throw notFound('article');
      const removed = await deps.db('articles_article_favorites').where({ article_id: a.id, user_id: user!.id }).delete();
      if (!removed) throw notFound('article');
      const fresh = (await articleById(deps.db, a.id, user!.id)) as ArticleX;
      return { status: 200, body: { article: (await articlesOut(deps.db, [{ row: fresh }], user!.id, false))[0] } };
    },
  },
  {
    method: 'GET',
    path: '/articles/feed',
    auth: 'required',
    async handler({ req, user, deps }) {
      const c = new Collector();
      const p = pageParams(req, c);
      if (c.failed) throw unprocessable(c);
      const { offset, limit } = window(p.offset as number, p.limit as number);
      const followed = deps.db('accounts_user_followers').where('to_user_id', user!.id).select('from_user_id');
      const total = (await deps.db('articles_article as a').whereIn('a.author_id', followed).count('* as n').first()) as { n: string | number };
      const rows = limit === 0 ? [] : ((await articleQuery(deps.db, user!.id).whereIn('a.author_id', followed).orderBy('a.created', 'desc').orderBy('a.id', 'desc').limit(limit).offset(offset)) as ArticleX[]);
      return {
        status: 200,
        body: { articlesCount: Number(total.n), articles: await articlesOut(deps.db, rows.map((row) => ({ row })), user!.id, true) },
      };
    },
  },
  {
    method: 'GET',
    path: '/articles',
    auth: 'none',
    async handler({ req, deps }) {
      const c = new Collector();
      const p = pageParams(req, c);
      if (c.failed) throw unprocessable(c);
      // no `auth=`: the view reads Django's lazy `request.user`, which loads the session, and SessionMiddleware adds
      // `Vary: Cookie` to whatever the view answers from here on (a 500 too), not to Ninja's 422 above. Rule headers.03.
      req.res?.vary('Cookie');
      const { offset, limit } = window(p.offset as number, p.limit as number);
      const tag = p.last(req.query.tag);
      const author = p.last(req.query.author);
      const favorited = p.last(req.query.favorited);
      // an empty value is no filter, as in `queryset.filter(...) if tag else queryset`
      const filter = (q: Knex.QueryBuilder) => {
        if (tag) q.whereExists(deps.db('articles_article_tags as at').join('articles_tag as t', 't.id', 'at.tag_id').whereRaw('at.article_id = a.id').where('t.name', tag).select(deps.db.raw('1')));
        if (author) q.whereExists(deps.db('accounts_user as u').whereRaw('u.id = a.author_id').where('u.username', author).select(deps.db.raw('1')));
        if (favorited) q.whereExists(deps.db('articles_article_favorites as f').join('accounts_user as u', 'u.id', 'f.user_id').whereRaw('f.article_id = a.id').where('u.username', favorited).select(deps.db.raw('1')));
        return q;
      };
      const total = (await filter(deps.db('articles_article as a')).count('* as n').first()) as { n: string | number };
      const rows = limit === 0 ? [] : ((await filter(articleQuery(deps.db, null)).orderBy('a.created', 'desc').orderBy('a.id', 'desc').limit(limit).offset(offset)) as ArticleX[]);
      // `list_articles` has no `auth=`: it never reads the token, so `favorited` and `following` are always false
      return { status: 200, body: { articles: await articlesOut(deps.db, rows.map((row) => ({ row })), null, true), articlesCount: Number(total.n) } };
    },
  },
  {
    method: 'POST',
    path: '/articles',
    auth: 'required',
    async handler({ req, user, deps }) {
      const data = parseArticleCreate(jsonBody(req.body as Buffer | undefined));
      // tags are created before, and outside, the article transaction: a failed insert leaves them behind
      const ids = data.tags ? await tagIds(deps.db, data.tags) : [];
      let row: ArticleRow;
      try {
        row = await deps.db.transaction(async (trx) => {
          const slug = await slugFor(trx, data.title, null);
          const [a] = (await trx('articles_article')
            .insert({
              author_id: user!.id,
              title: data.title,
              summary: data.summary,
              content: data.content,
              created: trx.raw('clock_timestamp()'),
              updated: trx.raw('clock_timestamp()'),
              slug,
            })
            .returning('*')) as ArticleRow[];
          if (ids.length) await setTags(trx, (a as ArticleRow).id, ids);
          return a as ArticleRow;
        });
      } catch (err) {
        if (!isIntegrity(err)) throw err;
        const field = uniqueField(err) ?? 'title';
        return { status: 409, body: { errors: { [field === 'slug' ? 'title' : field]: ['has already been taken'] } } };
      }
      const fresh = (await articleById(deps.db, row.id, user!.id)) as ArticleX;
      await deps.events.articlePublished(fresh, user!);
      return { status: 201, body: { article: (await articlesOut(deps.db, [{ row: fresh }], user!.id, false))[0] } };
    },
  },
  {
    method: 'GET',
    path: '/articles/:slug',
    auth: 'optional',
    async handler({ req, user, deps }) {
      const a = (await articleQuery(deps.db, user?.id ?? null).where('a.slug', req.params.slug as string).first()) as ArticleX | undefined;
      if (!a) throw notFound('article');
      return { status: 200, body: { article: (await articlesOut(deps.db, [{ row: a }], user?.id ?? null, false))[0] } };
    },
  },
  {
    method: 'DELETE',
    path: '/articles/:slug',
    auth: 'required',
    async handler({ req, user, deps }) {
      const a = await deps.db<ArticleRow>('articles_article').where('slug', req.params.slug as string).first();
      if (!a) throw notFound('article');
      if (a.author_id !== user!.id) throw forbidden('article');
      // Django's collector deletes the dependent rows itself (the FKs have no ON DELETE CASCADE), comments included
      await deps.db.transaction(async (trx) => {
        await trx('comments_comment').where('article_id', a.id).delete();
        await trx('articles_article_tags').where('article_id', a.id).delete();
        await trx('articles_article_favorites').where('article_id', a.id).delete();
        await trx('articles_article').where('id', a.id).delete();
      });
      return { status: 204, empty: true };
    },
  },
  {
    method: 'PUT',
    path: '/articles/:slug',
    auth: 'required',
    async handler({ req, user, deps }) {
      const data = parseArticleUpdate(jsonBody(req.body as Buffer | undefined));
      const a = (await articleQuery(deps.db, user!.id).where('a.slug', req.params.slug as string).first()) as ArticleX | undefined;
      if (!a) throw notFound('article');
      if (a.author_id !== user!.id) throw forbidden('article');
      const ids = data.tags ? await tagIds(deps.db, data.tags) : null;
      const title = data.title !== undefined ? data.title : a.title;
      // save() recomputes the slug in memory every time, but writes it only when the title is updated.
      // A null title, description or body fails in the database (NOT NULL): an unhandled error (500).
      const slug = await slugFor(deps.db, title === null ? 'None' : title, a.id);
      const changes: Record<string, unknown> = {};
      if (data.title !== undefined) Object.assign(changes, { title: data.title, slug });
      if (data.summary !== undefined) changes.summary = data.summary;
      if (data.content !== undefined) changes.content = data.content;
      const updated = await deps.db.transaction(async (trx) => {
        const [r] = (await trx('articles_article').where('id', a.id).update({ ...changes, updated: trx.raw('clock_timestamp()') }).returning('updated')) as { updated: string }[];
        if (ids) await setTags(trx, a.id, ids);
        return (r as { updated: string }).updated;
      });
      const merged: ArticleX = { ...a, ...(changes as Partial<ArticleRow>) };
      return {
        status: 200,
        body: { article: (await articlesOut(deps.db, [{ row: merged, slug, updated }], user!.id, false))[0] },
      };
    },
  },
  {
    method: 'GET',
    path: '/tags',
    auth: 'none',
    async handler({ deps }) {
      const rows = (await deps.db('articles_tag').orderBy('id').select('name')) as { name: string }[];
      return { status: 200, body: { tags: rows.map((r) => r.name) } };
    },
  },
];

