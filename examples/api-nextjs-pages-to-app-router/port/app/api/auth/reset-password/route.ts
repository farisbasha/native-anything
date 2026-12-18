import { hashPassword } from '@/lib/auth';
// Next.js' own ApiError, as in the original: it carries `statusCode`, not `status`, so the catch answers 500.
import { ApiError } from 'next/dist/server/api-utils';
import { recordMetric } from '@/lib/metrics';
import { unlockAccount } from '@/lib/accountLock';
import env from '@/lib/env';
import { updateUser } from 'models/user';
import { deletePasswordReset, getPasswordReset } from 'models/passwordReset';
import { deleteManySessions } from 'models/session';
import { resetPasswordSchema, validateWithSchema } from '@/lib/zod';
import { NextResponse } from 'next/server';
import { methods, type Input } from '@/lib/route';

const handlePOST = async (req: Request, { body }: Input) => {
  const { token, password } = validateWithSchema(resetPasswordSchema, body);

  if (!token) {
    throw new ApiError(422, 'Password reset token is required');
  }

  const passwordReset = await getPasswordReset(token);

  if (!passwordReset) {
    throw new ApiError(
      422,
      'Invalid password reset token. Please request a new one.'
    );
  }

  if (passwordReset.expiresAt < new Date()) {
    throw new ApiError(
      422,
      'Password reset token has expired. Please request a new one.'
    );
  }

  const hashedPassword = await hashPassword(password);

  const updatedUser = await updateUser({
    where: { email: passwordReset.email },
    data: {
      password: hashedPassword,
    },
  });

  if (!updatedUser) {
    throw new ApiError(500, 'Error updating password. Please try again.');
  }

  await unlockAccount(updatedUser);

  // Remove all active sessions for the user
  if (env.nextAuth.sessionStrategy === 'database') {
    await deleteManySessions({
      where: { userId: updatedUser.id },
    });
  }

  await deletePasswordReset(token);

  recordMetric('user.password.reset');

  return NextResponse.json(
    { message: 'Password reset successfully' },
    { status: 200 }
  );
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
