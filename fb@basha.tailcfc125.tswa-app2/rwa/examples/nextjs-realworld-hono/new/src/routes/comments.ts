import { Hono } from 'hono';
import { getCurrentUser } from '../lib/current-user.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { getComments } from '../lib/queries.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { commentSchema } from '../lib/validation.js';

export const comments = new Hono();

comments.get('/api/articles/:slug/comments', async (c) => ok(c, { comments: await getComments(c.req.param('slug')) }));

comments.post('/api/articles/:slug/comments', async (c) => {
  const body = await c.req.json();
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const article = await prisma.article.findUnique({ where: { slug: c.req.param('slug') }, include: { author: true } });
  if (!article) return notFound(c, 'Article not exists');
  const result = commentSchema.safeParse(body);
  if (!result.success) return badRequest(c, result.error);
  const data = await prisma.comment.create({
    data: { body: body.comment as string, articleId: article.id, authorId: currentUser.id },
    include: { author: true },
  });
  return ok(c, {
    comment: {
      ...data,
      createdAt: data.createdAt.toISOString(),
      updatedAt: data.updatedAt.toISOString(),
      author: userMapper(data.author),
    },
  });
});

// soft delete (`del = true`), only the author's own comment
comments.delete('/api/articles/:slug/comments/:commentId', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return forbidden(c);
  try {
    await prisma.comment.update({
      where: { article: { slug: c.req.param('slug') }, id: c.req.param('commentId'), authorId: currentUser.id },
      data: { del: true },
    });
  } catch {
    return badRequest(c, 'Delete comment fail');
  }
  return noContent(c);
});
