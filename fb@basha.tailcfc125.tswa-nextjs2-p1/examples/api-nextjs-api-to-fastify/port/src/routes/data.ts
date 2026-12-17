import type { FastifyInstance } from 'fastify';
import { getCurrentUser } from '../lib/current-user.js';
import { getArticle, getArticles, getPopularTags, getUserProfile } from '../lib/queries.js';
import { notFound, ok } from '../lib/response.js';

/**
 * Read endpoints that did NOT exist in the Next.js app: its pages read through server components
 * (src/actions/*.ts). They are new surface under /api/data so a mobile or web client can read what the pages
 * rendered. They have no counterpart on the old side, so `rwa prove api` cannot compare them over HTTP.
 */
const int = (v: unknown): number | undefined => {
  const n = Number.parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

export async function data(app: FastifyInstance): Promise<void> {
app.get('/api/data/articles', async (req, reply) => {
    const me = await getCurrentUser(req);
    const q = req.query as Record<string, unknown>;
    ok(
      reply,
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

app.get<{ Params: { slug: string } }>('/api/data/articles/:slug', async (req, reply) => {
    const me = await getCurrentUser(req);
    const article = await getArticle(req.params.slug, me?.id);
    if (!article) return void notFound(reply, "Article doesn't exist");
    ok(reply, { article });
});

app.get<{ Params: { username: string } }>('/api/data/profiles/:username', async (req, reply) => {
    const me = await getCurrentUser(req);
    const profile = await getUserProfile(req.params.username, me?.id);
    if (!profile) return void notFound(reply, 'User not exists');
    ok(reply, { profile });
});

app.get('/api/data/me', async (req, reply) => {
    const me = await getCurrentUser(req);
    ok(reply, { user: me });
});

app.get('/api/data/tags', async (_req, reply) => {
    ok(reply, { tags: await getPopularTags() });
});
}
