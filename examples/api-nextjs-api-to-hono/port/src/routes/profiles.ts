import { Hono } from 'hono';
import { getCurrentUser } from '../lib/current-user.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { revalidate } from '../lib/revalidate.js';
import { notFound, ok, unauthorized } from '../lib/response.js';

export const profiles = new Hono();

profiles.post('/api/profiles/:username/follow', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const followUser = await prisma.user.findUnique({ where: { username: c.req.param('username') } });
  if (!followUser) return notFound(c, 'User not exists');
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
  return ok(c, { profile: userMapper(followUser, true) });
});

profiles.delete('/api/profiles/:username/follow', async (c) => {
  const currentUser = await getCurrentUser(c);
  if (!currentUser) return unauthorized(c);
  const followUser = await prisma.user.findUnique({ where: { username: c.req.param('username') } });
  if (!followUser) return notFound(c, 'User not exists');
  await prisma.user.update({
    where: { id: currentUser.id },
    data: {
      following: { delete: { followerId_followingId: { followerId: currentUser.id, followingId: followUser.id } } },
    },
  });
  revalidate('/article/[slug]', '/profile/[username]');
  return ok(c, { profile: userMapper(followUser, false) });
});
