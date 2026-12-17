import { Router } from 'express';
import { getCurrentUser } from '../lib/current-user.js';
import { h, readJson } from '../lib/http.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { getComments } from '../lib/queries.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { commentSchema } from '../lib/validation.js';

export const comments = Router();

// app/api/articles/[slug]/comments/route.ts
comments.get(
  '/api/articles/:slug/comments',
  h(async (req, res) => {
    ok(res, { comments: await getComments(req.params.slug) });
  }),
);

comments.post(
  '/api/articles/:slug/comments',
  h(async (req, res) => {
    const body = readJson(req);
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug }, include: { author: true } });
    if (!article) return void notFound(res, 'Article not exists');
    const result = commentSchema.safeParse(body);
    if (!result.success) return void badRequest(res, result.error);
    const data = await prisma.comment.create({
      data: { body: body.comment as string, articleId: article.id, authorId: currentUser.id },
      include: { author: true },
    });
    ok(res, {
      comment: {
        ...data,
        createdAt: data.createdAt.toISOString(),
        updatedAt: data.updatedAt.toISOString(),
        author: userMapper(data.author),
      },
    });
  }),
);

// app/api/articles/[slug]/comments/[commentId]/route.ts: soft delete (`del = true`), only the author's own comment
comments.delete(
  '/api/articles/:slug/comments/:commentId',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void forbidden(res);
    try {
      await prisma.comment.update({
        where: { article: { slug: req.params.slug }, id: req.params.commentId, authorId: currentUser.id },
        data: { del: true },
      });
    } catch {
      return void badRequest(res, 'Delete comment fail');
    }
    noContent(res);
  }),
);
