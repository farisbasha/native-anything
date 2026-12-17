import type { FastifyRequest } from 'fastify';
import { userMapper } from './mapper.js';
import { prisma } from './prisma.js';
import { sessionFromRequest } from './session.js';

/** src/actions/getCurrentUser.ts: the session carries the email, the user row is looked up on every call. */
export async function getCurrentUser(req: FastifyRequest) {
  try {
    const session = await sessionFromRequest(req);
    if (!session?.email) return null;
    const user = await prisma.user.findUnique({ where: { email: session.email } });
    return user ? userMapper(user) : null;
  } catch {
    return null;
  }
}
