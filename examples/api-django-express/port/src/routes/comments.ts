import { forbidden, notFound } from '../errors.js';
import type { ArticleRow, CommentRow, UserRow } from '../models.js';
import { commentOut } from '../resources.js';
import { Collector, intParam, jsonBody, parseComment, unprocessable } from '../validation.js';
import type { Route } from './registry.js';

const BIGINT_MAX = 9223372036854775807n;

const findArticle = async (db: import('knex').Knex, slug: string) => {
  const a = (await db<ArticleRow>('articles_article').where('slug', slug).first()) as ArticleRow | undefined;
  if (!a) throw notFound('article');
  return a;
};

export const commentsRoutes: Route[] = [
  {
    method: 'GET',
    path: '/articles/:slug/comments',
    auth: 'optional',
    async handler({ req, user, deps }) {
      const article = await findArticle(deps.db, req.params.slug as string);
      const rows = (await deps.db<CommentRow>('comments_comment')
        .where('article_id', article.id)
        .whereNull('deleted_at')
        .orderBy('created', 'desc')
        .orderBy('id', 'desc')) as CommentRow[];
      const authors = new Map(
        rows.length ? (await deps.db<UserRow>('accounts_user').whereIn('id', [...new Set(rows.map((c) => c.author_id))])).map((u) => [u.id, u]) : [],
      );
      const followed = new Set<number>();
      if (user && rows.length) {
        const f = (await deps.db('accounts_user_followers').where('to_user_id', user.id).whereIn('from_user_id', [...authors.keys()]).select('from_user_id')) as { from_user_id: number }[];
        for (const r of f) followed.add(r.from_user_id);
      }
      return { status: 200, body: { comments: rows.map((c) => commentOut(c, authors.get(c.author_id) as UserRow, followed.has(c.author_id))) } };
    },
  },
  {
    method: 'POST',
    path: '/articles/:slug/comments',
    auth: 'required',
    async handler({ req, user, deps }) {
      const body = parseComment(jsonBody(req.body as Buffer | undefined));
      const article = await findArticle(deps.db, req.params.slug as string);
      const [comment] = (await deps.db('comments_comment')
        .insert({
          article_id: article.id,
          author_id: user!.id,
          content: body,
          created: deps.db.raw('clock_timestamp()'),
          updated: deps.db.raw('clock_timestamp()'),
        })
        .returning('*')) as CommentRow[];
      const owner = (await deps.db<UserRow>('accounts_user').where('id', article.author_id).first()) as UserRow;
      await deps.events.commentPosted(comment as CommentRow, article, owner, user!);
      // the author does not follow themselves
      return { status: 201, body: { comment: commentOut(comment as CommentRow, user!, false) } };
    },
  },
  {
    method: 'DELETE',
    path: '/articles/:slug/comments/:comment_id',
    auth: 'required',
    async handler({ req, user, deps }) {
      const c = new Collector();
      const id = intParam(c, 'comment_id', req.params.comment_id as string);
      if (c.failed) throw unprocessable(c);
      await findArticle(deps.db, req.params.slug as string);
      // looked up by id only, not by article, through the manager that hides deleted comments
      const comment = (BigInt(id as number) > BIGINT_MAX ? undefined : await deps.db<CommentRow>('comments_comment').where('id', id as number).whereNull('deleted_at').first()) as CommentRow | undefined;
      if (!comment) throw notFound('comment');
      const owner = (await deps.db('articles_article').where('id', comment.article_id).first('author_id')) as { author_id: number };
      if (comment.author_id !== user!.id && owner.author_id !== user!.id) throw forbidden('comment');
      // retention fixture: the row stays, `deleted_at` is stamped
      await deps.db('comments_comment').where('id', comment.id).update({ deleted_at: deps.db.raw('clock_timestamp()') });
      return { status: 204, empty: true };
    },
  },
];
