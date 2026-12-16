import { Router } from 'express';
import { getCurrentUser } from '../lib/current-user.js';
import { h } from '../lib/http.js';
import { getArticle, getArticles, getPopularTags, getUserProfile } from '../lib/queries.js';
import { notFound, ok } from '../lib/response.js';

/**
 * Read endpoints that did NOT exist in the Next.js app: its pages read through server components
 * (src/actions/*.ts). They are new surface under /api/data so a mobile or web client can read what the pages
 * rendered. They have no counterpart on the old side, so `rwa parity api` cannot compare them over HTTP.
 */
export const data = Router();

const int = (v: unknown): number | undefined => {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

data.get(
  '/api/data/articles',
  h(async (req, res) => {
    const me = await getCurrentUser(req);
    const q = req.query;
    ok(
      res,
      await getArticles(
        {
          page: int(q.page),
          pageSize: int(q.pageSize),
          tag: str(q.tag),
          feed: str(q.feed),
          author: str(q.author),
          favorited: str(q.favorited),
        },
        me?.id,
      ),
    );
  }),
);

data.get(
  '/api/data/articles/:slug',
  h(async (req, res) => {
    const me = await getCurrentUser(req);
    const article = await getArticle(req.params.slug, me?.id);
    if (!article) return void notFound(res, "Article doesn't exist");
    ok(res, { article });
  }),
);

data.get(
  '/api/data/profiles/:username',
  h(async (req, res) => {
    const me = await getCurrentUser(req);
    const profile = await getUserProfile(req.params.username, me?.id);
    if (!profile) return void notFound(res, 'User not exists');
    ok(res, { profile });
  }),
);

data.get(
  '/api/data/me',
  h(async (req, res) => {
    const me = await getCurrentUser(req);
    ok(res, { user: me });
  }),
);

data.get(
  '/api/data/tags',
  h(async (_req, res) => {
    ok(res, { tags: await getPopularTags() });
  }),
);
