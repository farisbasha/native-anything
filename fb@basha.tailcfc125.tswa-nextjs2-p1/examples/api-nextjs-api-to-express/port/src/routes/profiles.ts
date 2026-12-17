import { Router } from 'express';
import { getCurrentUser } from '../lib/current-user.js';
import { h } from '../lib/http.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { revalidate } from '../lib/revalidate.js';
import { notFound, ok, unauthorized } from '../lib/response.js';

export const profiles = Router();

// app/api/profiles/[username]/follow/route.ts
profiles.post(
  '/api/profiles/:username/follow',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const followUser = await prisma.user.findUnique({ where: { username: req.params.username } });
    if (!followUser) return void notFound(res, 'User not exists');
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
    ok(res, { profile: userMapper(followUser, true) });
  }),
);

profiles.delete(
  '/api/profiles/:username/follow',
  h(async (req, res) => {
    const currentUser = await getCurrentUser(req);
    if (!currentUser) return void unauthorized(res);
    const followUser = await prisma.user.findUnique({ where: { username: req.params.username } });
    if (!followUser) return void notFound(res, 'User not exists');
    await prisma.user.update({
      where: { id: currentUser.id },
      data: {
        following: { delete: { followerId_followingId: { followerId: currentUser.id, followingId: followUser.id } } },
      },
    });
    revalidate('/article/[slug]', '/profile/[username]');
    ok(res, { profile: userMapper(followUser, false) });
  }),
);
