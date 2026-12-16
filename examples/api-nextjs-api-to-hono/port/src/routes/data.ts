import { Hono } from 'hono';
import { getCurrentUser } from '../lib/current-user.js';
import { getArticle, getArticles, getPopularTags, getUserProfile } from '../lib/queries.js';
import { notFound, ok } from '../lib/response.js';

/** New read endpoints for what the old pages read through server components. Same paths as the Express port. */
export const data = new Hono();

const int = (v: string | undefined): number | undefined => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (v: string | undefined) => (v ? v : undefined);

data.get('/api/data/articles', async (c) => {
  const me = await getCurrentUser(c);
  const q = c.req.query();
  return ok(
    c,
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
});

data.get('/api/data/articles/:slug', async (c) => {
  const me = await getCurrentUser(c);
  const article = await getArticle(c.req.param('slug'), me?.id);
  return article ? ok(c, { article }) : notFound(c, "Article doesn't exist");
});

data.get('/api/data/profiles/:username', async (c) => {
  const me = await getCurrentUser(c);
  const profile = await getUserProfile(c.req.param('username'), me?.id);
  return profile ? ok(c, { profile }) : notFound(c, 'User not exists');
});

data.get('/api/data/me', async (c) => ok(c, { user: await getCurrentUser(c) }));
data.get('/api/data/tags', async (c) => ok(c, { tags: await getPopularTags() }));
