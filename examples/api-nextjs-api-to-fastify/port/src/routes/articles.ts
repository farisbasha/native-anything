import type { FastifyInstance } from 'fastify';
import slugify from 'slug';
import { getCurrentUser } from '../lib/current-user.js';
import { readJson } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { getArticle } from '../lib/queries.js';
import { revalidate } from '../lib/revalidate.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { articleInputSchema, articleUpdateSchema } from '../lib/validation.js';

const tagCreates = (tagList: string[] | undefined) =>
  tagList?.map((tag) => ({ tag: { connectOrCreate: { create: { name: tag }, where: { name: tag } } } }));

export async function articles(app: FastifyInstance): Promise<void> {
// app/api/articles/route.ts (POST only; the list is a server component read, see routes/data.ts)
app.post('/api/articles', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const body = readJson(req);
    const result = articleInputSchema.safeParse(body.article);
    if (!result.success) return void badRequest(reply, result.error);
    const { title, description = '', body: articleBody, tagList } = result.data;

    let slugTitle = slugify(title);
    let counter = 1;
    while (await prisma.article.findFirst({ where: { slug: slugTitle } })) {
      slugTitle = `${slugTitle}-${counter}`; // sic: suffixes accumulate (a-1, a-1-2)
      counter++;
    }
    try {
      const article = await prisma.article.create({
        data: {
          title,
          slug: slugTitle,
          description,
          body: articleBody,
          authorId: currentUser.id,
          tagList: { create: tagCreates(tagList) },
        },
      });
      ok(reply, { article });
    } catch {
      badRequest(reply, 'Create article failed');
    }
});

// app/api/articles/[slug]/route.ts
app.delete<{ Params: { slug: string } }>('/api/articles/:slug', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug } });
    if (!article) return void notFound(reply, "Article doesn't exist");
    if (article.authorId !== currentUser.id) return void forbidden(reply);
    try {
      await prisma.article.delete({ where: { id: article.id } });
    } catch {
      return void badRequest(reply, 'Delete article fail');
    }
    noContent(reply);
});

app.put<{ Params: { slug: string } }>('/api/articles/:slug', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug } });
    if (!article) return void notFound(reply, "Article doesn't exist");
    if (article.authorId !== currentUser.id) return void forbidden(reply);

    const body = readJson(req);
    const result = articleUpdateSchema.safeParse(body.article);
    if (!result.success) return void badRequest(reply, result.error);
    const { title, description = '', body: articleBody, tagList = [] } = result.data;
    try {
      const updated = await prisma.article.update({
        where: { id: article.id },
        data: {
          title,
          description,
          body: articleBody,
          slug: article.slug,
          tagList: { deleteMany: { articleId: article.id }, create: tagCreates(tagList) },
        },
      });
      ok(reply, { article: updated });
    } catch {
      badRequest(reply, 'Update article fail');
    }
});

// app/api/articles/[slug]/favorite/route.ts
app.post<{ Params: { slug: string } }>('/api/articles/:slug/favorite', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const { slug } = req.params;
    const article = await prisma.article.findUnique({ where: { slug } });
    if (!article) return void notFound(reply, 'Article not exists');
    try {
      await prisma.favorites.create({
        data: { favoriting: { connect: { id: article.id } }, favoritedBy: { connect: { id: currentUser.id } } },
      });
      revalidate('/', '/profile/[username]', `/article/${slug}`);
    } catch (e) {
      console.log(e);
    }
    ok(reply, await getArticle(slug, currentUser.id));
});

app.delete<{ Params: { slug: string } }>('/api/articles/:slug/favorite', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) throw new Error('User not login'); // sic: the original throws, which is an empty 500
    const { slug } = req.params;
    const article = await prisma.article.findUnique({ where: { slug } });
    if (!article) return void notFound(reply, 'Article not exists');
    try {
      await prisma.favorites.delete({ where: { articleId_userId: { articleId: article.id, userId: currentUser.id } } });
      revalidate('/', '/profile/[username]', `/article/${slug}`);
    } catch (e) {
      console.log(e);
    }
    ok(reply, await getArticle(slug, currentUser.id));
});
}
