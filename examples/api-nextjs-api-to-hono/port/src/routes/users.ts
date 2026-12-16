import bcrypt from 'bcrypt';
import { Hono } from 'hono';
import { userMapper } from '../lib/mapper.js';
import { prisma } from '../lib/prisma.js';
import { badRequest, ok } from '../lib/response.js';
import { userRegisterSchema } from '../lib/validation.js';

export const users = new Hono();

// app/api/users/route.ts. Answers the bare user (not wrapped in `{ user }`), as the original does.
users.post('/api/users', async (c) => {
  const body = await c.req.json(); // throws on bad JSON -> onError -> empty 500, like Next.js
  const result = userRegisterSchema.safeParse(body.user);
  if (!result.success) return badRequest(c, result.error);
  const { username, email, password } = result.data;
  const hashPassword = await bcrypt.hash(password, 10);
  try {
    const user = await prisma.user.create({ data: { username, email, password: hashPassword } });
    return ok(c, userMapper(user));
  } catch {
    return badRequest(c, 'Register fail');
  }
});

// app/api/user/route.ts. KNOWN OLD DEFECT kept so the port works the same: no session check, the user is picked by `body.user.id`.
users.put('/api/user', async (c) => {
  const body = await c.req.json();
  const data: Record<string, unknown> = {};
  for (const key of ['username', 'email', 'bio', 'image']) if (body.user[key]) data[key] = body.user[key];
  if (body.user.password) data.password = await bcrypt.hash(body.user.password, 10);
  try {
    const user = await prisma.user.update({ where: { id: body.user.id as string }, data });
    return ok(c, { user: userMapper(user) });
  } catch {
    return badRequest(c, 'Update user fail');
  }
});
