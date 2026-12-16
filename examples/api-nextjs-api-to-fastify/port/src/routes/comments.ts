import type { FastifyInstance } from 'fastify';
import { getCurrentUser } from '../lib/current-user.js';
import { readJson } from '../lib/http.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { getComments } from '../lib/queries.js';
import { badRequest, forbidden, noContent, notFound, ok, unauthorized } from '../lib/response.js';
import { commentSchema } from '../lib/validation.js';

export async function comments(app: FastifyInstance): Promise<void> {
// app/api/articles/[slug]/comments/route.ts
app.get<{ Params: { slug: string } }>('/api/articles/:slug/comments', async (req, reply) => {
    ok(reply, { comments: await getComments(req.params.slug) });
});

app.post<{ Params: { slug: string } }>('/api/articles/:slug/comments', async (req, reply) => {
    const body = readJson(req);
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const article = await prisma.article.findUnique({ where: { slug: req.params.slug }, include: { author: true } });
    if (!article) return void notFound(reply, 'Article not exists');
    const result = commentSchema.safeParse(body);
    if (!result.success) return void badRequest(reply, result.error);
    const data = await prisma.comment.create({
      data: { body: body.comment as string, articleId: article.id, authorId: currentUser.id },
      include: { author: true },
    });
    ok(reply, {
      comment: {
        ...data,
        createdAt: data.createdAt.toISOString(),
        updatedAt: data.updatedAt.toISOString(),
        author: userMapper(data.author),
      },
    });
});

// app/api/articles/[slug]/comments/[commentId]/route.ts: soft delete (`del = true`), only the author's own comment
app.delete<{ Params: { slug: string; commentId: string } }>('/api/articles/:slug/comments/:commentId', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void forbidden(reply);
    try {
      await prisma.comment.update({
        where: { article: { slug: req.params.slug }, id: req.params.commentId, authorId: currentUser.id },
        data: { del: true },
      });
    } catch {
      return void badRequest(reply, 'Delete comment fail');
    }
    noContent(reply);
});
}
