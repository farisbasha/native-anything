import { Router } from 'express';
import slugify from 'slug';
import { getCurrentUser } from '../lib/current-user.js';
import { h, readJson } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { getArticle } from '../lib/queries.js';
import { revalidate } from '../lib/revalidate.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { articleInputSchema, articleUpdateSchema } from '../lib/validation.js';

export const articles = Router();

const tagCreates = (tagList: string[] | undefined) =>
  tagList?.map((tag) => ({ tag: { connectOrCreate: { create: { name: tag }, where: { name: tag } } } }));

// app/api/articles/route.ts (POST only; the list is a server component read, see routes/data.ts)
articles.post(
  '/api/articles',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const body = readJson(req);
    const result = articleInputSchema.safeParse(body.article);
    if (!result.success) return void badRequest(res, result.error);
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
      ok(res, { article });
    } catch {
      badRequest(res, 'Create article failed');
    }
  }),
);

// app/api/articles/[slug]/route.ts
articles.delete(
  '/api/articles/:slug',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug } });
    if (!article) return void notFound(res, "Article doesn't exist");
    if (article.authorId !== currentUser.id) return void forbidden(res);
    try {
      await prisma.article.delete({ where: { id: article.id } });
    } catch {
      return void badRequest(res, 'Delete article fail');
    }
    noContent(res);
  }),
);

articles.put(
  '/api/articles/:slug',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug } });
    if (!article) return void notFound(res, "Article doesn't exist");
    if (article.authorId !== currentUser.id) return void forbidden(res);

    const body = readJson(req);
    const result = articleUpdateSchema.safeParse(body.article);
    if (!result.success) return void badRequest(res, result.error);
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
      ok(res, { article: updated });
    } catch {
      badRequest(res, 'Update article fail');
    }
  }),
);

// app/api/articles/[slug]/favorite/route.ts
articles.post(
  '/api/articles/:slug/favorite',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const { slug } = req.params;
    const article = await prisma.article.findUnique({ where: { slug } });
    if (!article) return void notFound(res, 'Article not exists');
    try {
      await prisma.favorites.create({
        data: { favoriting: { connect: { id: article.id } }, favoritedBy: { connect: { id: currentUser.id } } },
      });
      revalidate('/', '/profile/[username]', `/article/${slug}`);
    } catch (e) {
      console.log(e);
    }
    ok(res, await getArticle(slug, currentUser.id));
  }),
);

articles.delete(
  '/api/articles/:slug/favorite',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) throw new Error('User not login'); // sic: the original throws, which is an empty 500
    const { slug } = req.params;
    const article = await prisma.article.findUnique({ where: { slug } });
    if (!article) return void notFound(res, 'Article not exists');
    try {
      await prisma.favorites.delete({ where: { articleId_userId: { articleId: article.id, userId: currentUser.id } } });
      revalidate('/', '/profile/[username]', `/article/${slug}`);
    } catch (e) {
      console.log(e);
    }
    ok(res, await getArticle(slug, currentUser.id));
  }),
);
