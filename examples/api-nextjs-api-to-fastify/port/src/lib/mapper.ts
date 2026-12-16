import type { User } from '@prisma/client';

export const defaultImage = process.env.DEFAULT_USER_AVATAR || '';

export function userMapper(user: User, following = false) {
  const { id, username, email, bio, image } = user;
  return { id, username, email, bio, image: image || defaultImage, following };
}
