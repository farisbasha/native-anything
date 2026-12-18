import { getUser } from 'models/user';
import { ApiError } from '@/lib/errors';
import { deleteVerificationToken } from 'models/verificationToken';
import { isAccountLocked, sendLockoutEmail } from '@/lib/accountLock';
import { resendLinkRequestSchema, validateWithSchema } from '@/lib/zod';
import { methods, type Input } from '@/lib/route';

// Resend unlock account email
const handlePOST = async (req: Request, { body }: Input) => {
  const { email, expiredToken } = validateWithSchema(
    resendLinkRequestSchema,
    body
  );

  const user = await getUser({ email });

  if (!user) {
    throw new ApiError(400, 'User not found');
  }

  if (!isAccountLocked(user)) {
    throw new ApiError(
      400,
      'Your account is already active. Please try logging in.'
    );
  }

  await deleteVerificationToken(expiredToken);
  await sendLockoutEmail(user, true);

  return new Response(null, { status: 204 });
};

const handlers = methods('POST', { POST: handlePOST });

export const GET = handlers.GET;
export const POST = handlers.POST;
export const PUT = handlers.PUT;
export const PATCH = handlers.PATCH;
export const DELETE = handlers.DELETE;
export const HEAD = handlers.HEAD;
export const OPTIONS = handlers.OPTIONS;
