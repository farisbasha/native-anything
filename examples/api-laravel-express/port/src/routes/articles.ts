import { type Request, type RequestHandler, Router } from 'express';
import type { Knex } from 'knex';
import { now } from '../db.js';
import { currentUser } from '../http/auth.js';
import { forbidden, notFound } from '../http/errors.js';
import { wrap } from '../http/input.js';
import type { ArticleRow, CommentRow, UserRow } from '../models.js';
import * as resource from '../resources.js';
import { slug as slugify } from '../slug.js';
import { type Rules, type Rule, unique, validate } from '../validation.js';
import { type Deps, formRequest } from './users.js';
import { route } from './registry.js';

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const FILTER_LIMIT = 20;
const FILTER_OFFSET = 0;

/** BaseArticleRequest::prepareForValidation + validationData: derive `slug` from the title. */
function articleInput(input: Record<string, unknown>): unknown {
  const article = wrap(input.article) as Record<string, unknown>;
  const copy: Record<string, unknown> = { ...article };
  if (typeof copy.title === 'string') copy.slug = slugify(copy.title);
  else delete copy.slug;
  return copy;
}

export function articlesRouter(deps: Deps, auth: RequestHandler) {
  const r = Router({ caseSensitive: true });
  const { db } = deps;
  const ctx = async (req: Request): Promise<resource.Ctx> => ({
    db,
    viewer: await currentUser(req, db, deps.secret),
    secret: deps.secret,
    jwtExpiration: deps.jwtExpiration,
  });
  const me = async (req: Request) => (await currentUser(req, db, deps.secret)) as UserRow;
  const bySlug = async (slug: string) => {
    const a = await db<ArticleRow>('articles').where('slug', slug).first();
    if (!a) throw notFound();
    return a;
  };
  const feedRules: Rules = { limit: ['sometimes', 'integer', 'min:0'], offset: ['sometimes', 'integer', 'min:0'] };
  const page = (v: Record<string, unknown>) => [
    Number(v.limit ?? FILTER_LIMIT),
    Number(v.offset ?? FILTER_OFFSET),
  ];
  const collection = async (req: Request, rows: ArticleRow[]) => {
    const c = await ctx(req);
    const articles = [];
    for (const a of rows) articles.push(await resource.article(c, a));
    return { articles, articlesCount: articles.length };
  };

  // ArticleController@list (ArticleListRequest)
  route(r, 'get', '/articles', async (req, res) => {
    const v = await formRequest(deps, req.input, {
      ...feedRules,
      tag: ['sometimes', 'string'],
      author: ['sometimes', 'string'],
      favorited: ['sometimes', 'string'],
    });
    const [limit, offset] = page(v);
    const q = db<ArticleRow>('articles').orderBy('created_at', 'desc').orderBy('id', 'desc').limit(limit).offset(offset);
    if (v.tag)
      q.whereExists(function (this: Knex.QueryBuilder) {
        this.select(db.raw('1'))
          .from('article_tag')
          .join('tags', 'tags.id', 'article_tag.tag_id')
          .whereRaw('article_tag.article_id = articles.id')
          .where('tags.name', v.tag as string);
      });
    if (v.author)
      q.whereExists(function (this: Knex.QueryBuilder) {
        this.select(db.raw('1')).from('users').whereRaw('users.id = articles.author_id').where('users.username', v.author as string);
      });
    if (v.favorited)
      q.whereExists(function (this: Knex.QueryBuilder) {
        this.select(db.raw('1'))
          .from('article_favorite')
          .join('users', 'users.id', 'article_favorite.user_id')
          .whereRaw('article_favorite.article_id = articles.id')
          .where('users.username', v.favorited as string);
      });
    res.json(await collection(req, await q));
  });

  // ArticleController@feed (FeedRequest): articles of the authors the user follows
  route(r, 'get', '/articles/feed', auth, async (req, res) => {
    const v = await formRequest(deps, req.input, feedRules);
    const [limit, offset] = page(v);
    const user = await me(req);
    const followed = db('author_follower').where('author_id', user.id).select('follower_id');
    const rows = await db<ArticleRow>('articles')
      .whereIn('author_id', followed)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(limit)
      .offset(offset);
    res.json(await collection(req, rows));
  });

  // ArticleController@create (NewArticleRequest)
  route(r, 'post', '/articles', auth, async (req, res) => {
    const user = await me(req);
    const v = await formRequest(deps, articleInput(req.input), {
      title: ['string', 'max:255', 'required'],
      slug: ['string', 'max:255', unique('articles', 'slug'), 'required'],
      description: ['string', 'max:510', 'required'],
      body: ['string', 'required'],
      tagList: ['sometimes', 'array'],
      'tagList.*': ['required', 'string', 'max:255'],
    });
    const stamp = now();
    const [row] = (await db<ArticleRow>('articles')
      .insert({
        author_id: user.id,
        slug: v.slug as string,
        title: v.title as string,
        description: v.description as string,
        body: v.body as string,
        created_at: stamp,
        updated_at: stamp,
      })
      .returning('*')) as ArticleRow[];
    const tags = v.tagList;
    if (Array.isArray(tags) || isObj(tags)) {
      for (const name of Object.values(tags as object) as string[]) {
        // Tag::firstOrCreate + syncWithoutDetaching
        let tag = await db('tags').where('name', name).first('id');
        if (!tag) [tag] = await db('tags').insert({ name, created_at: stamp, updated_at: stamp }).returning('id');
        await db('article_tag').insert({ article_id: row.id, tag_id: tag.id }).onConflict(['article_id', 'tag_id']).ignore();
      }
    }
    await deps.events.articlePublished(row, user);
    res.status(201).json({ article: await resource.article(await ctx(req), row) });
  });

  // ArticleController@show
  route(r, 'get', '/articles/:slug', async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    res.json({ article: await resource.article(await ctx(req), a) });
  });

  // ArticleController@update (UpdateArticleRequest): validation, then lookup, then ArticlePolicy
  route(r, 'put', '/articles/:slug', auth, async (req, res) => {
    const current = await db<ArticleRow>('articles').where('slug', req.params.slug as string).first();
    const slugRules: Rule[] = ['string', 'max:255', unique('articles', 'slug', current?.id), 'required_with:title'];
    const v = await formRequest(deps, articleInput(req.input), {
      title: ['string', 'max:255', 'required_without_all:description,body'],
      slug: slugRules,
      description: ['string', 'max:510', 'required_without_all:title,body'],
      body: ['string', 'required_without_all:title,description'],
    });
    const a = await bySlug(req.params.slug as string);
    if (a.author_id !== (await me(req)).id) throw forbidden();
    const changed = Object.fromEntries(Object.entries(v).filter(([k, val]) => (a as unknown as Record<string, unknown>)[k] !== val));
    let row = a;
    if (Object.keys(changed).length)
      [row] = (await db<ArticleRow>('articles').where('id', a.id).update({ ...changed, updated_at: now() }).returning('*')) as ArticleRow[];
    res.json({ article: await resource.article(await ctx(req), row) });
  });

  // ArticleController@delete (rows go with it through ON DELETE CASCADE)
  route(r, 'delete', '/articles/:slug', auth, async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    if (a.author_id !== (await me(req)).id) throw forbidden();
    await db('articles').where('id', a.id).delete();
    res.json({ message: 'Article deleted.' });
  });

  // CommentsController@list
  route(r, 'get', '/articles/:slug/comments', async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    const rows = await db<CommentRow>('comments').where('article_id', a.id).whereNull('deleted_at').orderBy('id');
    const c = await ctx(req);
    const comments = [];
    for (const m of rows) comments.push(await resource.comment(c, m));
    res.json({ comments });
  });

  // CommentsController@create (NewCommentRequest)
  route(r, 'post', '/articles/:slug/comments', auth, async (req, res) => {
    const v = await formRequest(deps, wrap(req.input.comment), { body: ['required', 'string'] });
    const a = await bySlug(req.params.slug as string);
    const user = await me(req);
    const stamp = now();
    const [row] = (await db<CommentRow>('comments')
      .insert({ article_id: a.id, author_id: user.id, body: v.body as string, created_at: stamp, updated_at: stamp })
      .returning('*')) as CommentRow[];
    const owner = (await db<UserRow>('users').where('id', a.author_id).first()) as UserRow;
    await deps.events.commentPosted(row, a, owner, user);
    res.status(201).json({ comment: await resource.comment(await ctx(req), row) });
  });

  // CommentsController@delete: soft delete (CommentPolicy: only the author)
  route(r, 'delete', '/articles/:slug/comments/:id', auth, async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    const id = parseInt(String(req.params.id), 10) || 0;
    const m = await db<CommentRow>('comments').where({ article_id: a.id, id }).whereNull('deleted_at').first();
    if (!m) throw notFound();
    if (m.author_id !== (await me(req)).id) throw forbidden();
    await db('comments').where('id', m.id).update({ deleted_at: now(), updated_at: now() });
    res.json({ message: 'Comment deleted.' });
  });

  // FavoritesController@add / @remove
  route(r, 'post', '/articles/:slug/favorite', auth, async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    const user = await me(req);
    await db('article_favorite').insert({ article_id: a.id, user_id: user.id }).onConflict(['article_id', 'user_id']).ignore();
    res.json({ article: await resource.article(await ctx(req), a) });
  });
  route(r, 'delete', '/articles/:slug/favorite', auth, async (req, res) => {
    const a = await bySlug(req.params.slug as string);
    const user = await me(req);
    await db('article_favorite').where({ article_id: a.id, user_id: user.id }).delete();
    res.json({ article: await resource.article(await ctx(req), a) });
  });
  return r;
}
