import { hashPassword, verifyPassword } from '@/lib/auth';
import { getSession } from '@/lib/session';
// Next.js' own ApiError, as in the original: it carries `statusCode`, not `status`, so the catch answers 500.
import { ApiError } from 'next/dist/server/api-utils';
import { recordMetric } from '@/lib/metrics';
import { getCookie } from 'cookies-next/server';
import { cookies } from 'next/headers';
import { sessionTokenCookieName } from '@/lib/nextAuth';
import env from '@/lib/env';
import { findFirstUserOrThrow, updateUser } from 'models/user';
import { deleteManySessions } from 'models/session';
import { validateWithSchema, updatePasswordSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handlePUT = async (req: Request, { body }: Input) => {
  const session = await getSession();

  const { currentPassword, newPassword } = validateWithSchema(
    updatePasswordSchema,
    body
  );

  const user = await findFirstUserOrThrow({
    where: { id: session?.user.id },
  });

  if (!(await verifyPassword(currentPassword, user.password as string))) {
    throw new ApiError(400, 'Your current password is incorrect');
  }

  await updateUser({
    where: { id: session?.user.id },
    data: { password: await hashPassword(newPassword) },
  });

  // Remove all sessions other than the current one
  if (env.nextAuth.sessionStrategy === 'database') {
    const sessionToken = await getCookie(sessionTokenCookieName, { cookies });

    await deleteManySessions({
      where: {
        userId: session?.user.id,
        NOT: {
          sessionToken,
        },
      },
    });
  }

  recordMetric('user.password.updated');

  return NextResponse.json({ data: {} }, { status: 200 });
};

const handlers = methods('PUT', { PUT: handlePUT });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
