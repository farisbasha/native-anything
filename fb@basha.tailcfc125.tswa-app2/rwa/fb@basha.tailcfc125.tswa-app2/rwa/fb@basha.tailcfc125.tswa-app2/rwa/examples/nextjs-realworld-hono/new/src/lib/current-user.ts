import type { Context } from 'hono';
import { userMapper } from './mapper.js';
import { prisma } from './prisma.js';
import { sessionFromContext } from './session.js';

/** src/actions/getCurrentUser.ts: the session carries the email, the user row is looked up on every call. */
export async function getCurrentUser(c: Context) {
  try {
    const session = await sessionFromContext(c);
    if (!session?.email) return null;
    const user = await prisma.user.findUnique({ where: { email: session.email } });
    return user ? userMapper(user) : null;
  } catch {
    return null;
  }
}
