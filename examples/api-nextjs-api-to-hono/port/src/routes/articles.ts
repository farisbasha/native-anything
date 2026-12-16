import { Hono } from 'hono';
import slugify from 'slug';
import { getCurrentUser } from '../lib/current-user.js';
import { prisma } from '../lib/prisma.js';
import { getArticle } from '../lib/queries.js';
import { revalidate } from '../lib/revalidate.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { articleInputSchema, articleUpdateSchema } from '../lib/validation.js';

export const articles = new Hono();

const tagCreates = (tagList: string[] | undefined) =>
  tagList?.map((tag) => ({ tag: { connectOrCreate: { create: { name: tag }, where: { name: tag } } } }));

articles.post('/api/articles', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const body = await c.req.json();
  const result = articleInputSchema.safeParse(body.article);
  if (!result.success) return badRequest(c, result.error);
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
    return ok(c, { article });
  } catch {
    return badRequest(c, 'Create article failed');
  }
});

articles.delete('/api/articles/:slug', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const article = await prisma.article.findUnique({ where: { slug: c.req.param('slug') } });
  if (!article) return notFound(c, "Article doesn't exist");
  if (article.authorId !== currentUser.id) return forbidden(c);
  try {
    await prisma.article.delete({ where: { id: article.id } });
  } catch {
    return badRequest(c, 'Delete article fail');
  }
  return noContent(c);
});

articles.put('/api/articles/:slug', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const article = await prisma.article.findUnique({ where: { slug: c.req.param('slug') } });
  if (!article) return notFound(c, "Article doesn't exist");
  if (article.authorId !== currentUser.id) return forbidden(c);

  const body = await c.req.json();
  const result = articleUpdateSchema.safeParse(body.article);
  if (!result.success) return badRequest(c, result.error);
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
    return ok(c, { article: updated });
  } catch {
    return badRequest(c, 'Update article fail');
  }
});

articles.post('/api/articles/:slug/favorite', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const slug = c.req.param('slug');
  const article = await prisma.article.findUnique({ where: { slug } });
  if (!article) return notFound(c, 'Article not exists');
  try {
    await prisma.favorites.create({
      data: { favoriting: { connect: { id: article.id } }, favoritedBy: { connect: { id: currentUser.id } } },
    });
    revalidate('/', '/profile/[username]', `/article/${slug}`);
  } catch (e) {
    console.log(e);
  }
  return ok(c, await getArticle(slug, currentUser.id));
});

articles.delete('/api/articles/:slug/favorite', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) throw new Error('User not login'); // sic: the original throws, which is an empty 500
  const slug = c.req.param('slug');
  const article = await prisma.article.findUnique({ where: { slug } });
  if (!article) return notFound(c, 'Article not exists');
  try {
    await prisma.favorites.delete({ where: { articleId_userId: { articleId: article.id, userId: currentUser.id } } });
    revalidate('/', '/profile/[username]', `/article/${slug}`);
  } catch (e) {
    console.log(e);
  }
  return ok(c, await getArticle(slug, currentUser.id));
});
