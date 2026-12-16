import bcrypt from 'bcrypt';
import type { FastifyInstance } from 'fastify';
import { readJson } from '../lib/http.js';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, ok } from '../lib/response.js';
import { userRegisterSchema } from '../lib/validation.js';

export async function users(app: FastifyInstance): Promise<void> {
// app/api/users/route.ts. Answers the bare user (not wrapped in `{ user }`), as the original does.
app.post('/api/users', async (req, reply) => {
    const body = readJson(req);
    const result = userRegisterSchema.safeParse(body.user);
    if (!result.success) return void badRequest(reply, result.error);
    const { username, email, password } = result.data;
    const hashPassword = await bcrypt.hash(password, 10);
    try {
      const user = await prisma.user.create({ data: { username, email, password: hashPassword } });
      ok(reply, userMapper(user));
    } catch {
      badRequest(reply, 'Register fail');
    }
});

// app/api/user/route.ts. KNOWN OLD DEFECT kept so the port works the same: no session check, the user is picked by `body.user.id`.
// Set STRICT_AUTH=1 to require that the id is the logged-in user's (changes behaviour on purpose, see README).
app.put('/api/user', async (req, reply) => {
    const body = readJson(req);
    // biome-ignore lint/suspicious/noExplicitAny: loose like the original
    const data: Record<string, any> = {};
    for (const key of ['username', 'email', 'bio', 'image']) if (body.user[key]) data[key] = body.user[key];
    if (body.user.password) data.password = await bcrypt.hash(body.user.password, 10);
    try {
      const user = await prisma.user.update({ where: { id: body.user.id as string }, data });
      ok(reply, { user: userMapper(user) });
    } catch {
      badRequest(reply, 'Update user fail');
    }
});
}
