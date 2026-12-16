import type { FastifyInstance } from 'fastify';
import { getCurrentUser } from '../lib/current-user.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { revalidate } from '../lib/revalidate.js';
import { notFound, ok, unauthorized } from '../lib/response.js';

export async function profiles(app: FastifyInstance): Promise<void> {
// app/api/profiles/[username]/follow/route.ts
app.post<{ Params: { username: string } }>('/api/profiles/:username/follow', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const followUser = await prisma.user.findUnique({ where: { username: req.params.username } });
    if (!followUser) return void notFound(reply, 'User not exists');
    await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        following: {
          connectOrCreate: {
            where: { followerId_followingId: { followerId: currentUser.id, followingId: followUser.id } },
            create: { followingId: followUser.id },
          },
        },
      },
    });
    revalidate('/article/[slug]', '/profile/[username]');
    ok(reply, { profile: userMapper(followUser, true) });
});

app.delete<{ Params: { username: string } }>('/api/profiles/:username/follow', async (req, reply) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(reply);
    const followUser = await prisma.user.findUnique({ where: { username: req.params.username } });
    if (!followUser) return void notFound(reply, 'User not exists');
    await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        following: { delete: { followerId_followingId: { followerId: currentUser.id, followingId: followUser.id } } },
      },
    });
    revalidate('/article/[slug]', '/profile/[username]');
    ok(reply, { profile: userMapper(followUser, false) });
});
}
